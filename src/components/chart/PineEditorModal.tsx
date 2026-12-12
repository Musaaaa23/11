import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  Code2,
  Globe,
  Lock,
  LogIn,
  MoreHorizontal,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Shield,
  SlidersHorizontal,
  Terminal,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  Candle,
  IndicatorScriptCategory,
  IndicatorVisibility,
  Language,
  PineScriptItem,
} from '../../types/market';
import { t } from '../../i18n/translations';
import {
  compileAndRunPineScript,
  compileAndRunPineScriptAsync,
  DEFAULT_STARTER_PINE_CODE,
  PINE_TEMPLATES,
  type PineCompileResult,
} from '../../utils/pineEngine';
import { CodeEditor } from '../../editor/CodeEditor';
import { COMMAND_DOCS, type DocCategory } from '../../editor/languageDef';

interface PineEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  scripts: PineScriptItem[];
  initialScript?: PineScriptItem | null;
  candles: Candle[];
  symbol?: string;
  timeframe?: string;
  user: User | null;
  onSignIn: () => Promise<void>;
  onSaveScript: (script: PineScriptItem, enableOnChart?: boolean) => void;
  onPublishScript: (payload: {
    script: PineScriptItem;
    visibility: IndicatorVisibility;
    description: string;
    scriptCategory: IndicatorScriptCategory;
    authorName: string;
    applyToChart: boolean;
  }) => Promise<void>;
  onDeleteScript: (script: PineScriptItem) => void;
  lang: Language;
}

type IdeMainTab = 'code' | 'inputs' | 'strategy' | 'docs';

const SNIPPETS = [
  'ta.ema(close, 20)',
  'ta.rsi(close, 14)',
  '[st, dir] = ta.supertrend(3, 10)',
  'table.new(position.top_right, 2, 2, bgcolor=#0F172AE6)',
  'polyline.new(pts, curved=true, line_color=color.aqua)',
  'box.new(left=bar_index-2, top=low[0], right=bar_index+8, bottom=high[2], bgcolor=color.new(color.green, 82))',
  'strategy.entry("Long", strategy.long)',
];

export const PineEditorModal: React.FC<PineEditorModalProps> = ({
  isOpen,
  onClose,
  scripts,
  initialScript,
  candles,
  symbol = 'BTCUSDT',
  timeframe = '1H',
  user,
  onSignIn,
  onSaveScript,
  onPublishScript,
  onDeleteScript,
  lang,
}) => {
  const [editingId, setEditingId] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [code, setCode] = useState<string>(DEFAULT_STARTER_PINE_CODE);
  const [inputValues, setInputValues] = useState<Record<string, number | boolean | string>>({});
  const [enabled, setEnabled] = useState<boolean>(true);
  const [visibility, setVisibility] = useState<IndicatorVisibility>('private');
  const [scriptCategory, setScriptCategory] = useState<IndicatorScriptCategory>('trend');
  const [authorName, setAuthorName] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [scriptPickerOpen, setScriptPickerOpen] = useState<boolean>(false);
  const [publishSheetOpen, setPublishSheetOpen] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [consoleOpen, setConsoleOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<IdeMainTab>('code');
  const [docSearch, setDocSearch] = useState<string>('');
  const [docCategory, setDocCategory] = useState<'all' | DocCategory>('all');
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({ line: 1, col: 1 });
  const [workerResult, setWorkerResult] = useState<PineCompileResult | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current && !initialScript) return;
    wasOpenRef.current = true;

    const defaultAuthor = user?.displayName || user?.email?.split('@')[0] || 'Trader';

    if (initialScript) {
      const isForeignCommunity =
        initialScript.category !== 'user' &&
        (!user || (initialScript.authorId && initialScript.authorId !== user.uid));
      setEditingId(isForeignCommunity ? `pine_${Date.now()}` : initialScript.id);
      setName(isForeignCommunity ? `${initialScript.name} (Copy)` : initialScript.name);
      setDescription(initialScript.description ?? '');
      setCode(initialScript.code || DEFAULT_STARTER_PINE_CODE);
      setInputValues(initialScript.inputValues ?? {});
      setEnabled(isForeignCommunity ? true : initialScript.enabled);
      setVisibility(isForeignCommunity ? 'private' : initialScript.visibility ?? 'private');
      setScriptCategory(initialScript.scriptCategory ?? 'trend');
      setAuthorName(isForeignCommunity ? defaultAuthor : initialScript.author ?? defaultAuthor);
    } else if (scripts.length > 0) {
      const first = scripts[0];
      setEditingId(first.id);
      setName(first.name);
      setDescription(first.description ?? '');
      setCode(first.code);
      setInputValues(first.inputValues ?? {});
      setEnabled(first.enabled);
      setVisibility(first.visibility ?? 'private');
      setScriptCategory(first.scriptCategory ?? 'trend');
      setAuthorName(first.author ?? defaultAuthor);
    } else {
      setEditingId(`pine_${Date.now()}`);
      setName(t(lang, 'untitledScript'));
      setDescription('');
      setCode(DEFAULT_STARTER_PINE_CODE);
      setInputValues({});
      setEnabled(true);
      setVisibility('private');
      setScriptCategory('trend');
      setAuthorName(defaultAuthor);
    }
    setActiveTab('code');
    setMenuOpen(false);
    setScriptPickerOpen(false);
    setPublishSheetOpen(false);
    setPublishError(null);
  }, [isOpen, initialScript, scripts, lang, user]);

  // Synchronous quick preview (with debounced Web Worker execution for full sandbox isolation & watchdog)
  const syncPreview = useMemo(() => {
    if (!isOpen) return null;
    return compileAndRunPineScript(
      {
        id: editingId || 'preview',
        name: name || t(lang, 'untitledScript'),
        code,
        inputValues,
        overlay: true,
        enabled: true,
        updatedAt: Date.now(),
      },
      candles,
      symbol,
      timeframe
    );
  }, [isOpen, editingId, name, code, inputValues, candles, symbol, timeframe, lang]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void compileAndRunPineScriptAsync(
        {
          id: editingId || 'preview',
          name: name || t(lang, 'untitledScript'),
          code,
          inputValues,
          overlay: true,
          enabled: true,
          updatedAt: Date.now(),
        },
        candles,
        symbol,
        timeframe
      ).then((res) => {
        if (!cancelled) setWorkerResult(res);
      });
    }, 140);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, editingId, name, code, inputValues, candles, symbol, timeframe, lang]);

  const compilePreview: PineCompileResult =
    workerResult ??
    syncPreview ?? {
      ok: true,
      evaluated: { id: 'preview', name: '', overlay: true, plots: [], signals: [] },
      logs: [],
    };

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return COMMAND_DOCS.filter((d) => {
      if (docCategory !== 'all' && d.category !== docCategory) return false;
      if (!q) return true;
      return (
        d.label.toLowerCase().includes(q) ||
        d.signature.toLowerCase().includes(q) ||
        d.descAr.toLowerCase().includes(q) ||
        d.descEn.toLowerCase().includes(q)
      );
    });
  }, [docSearch, docCategory]);

  if (!isOpen) return null;

  const isRtl = lang === 'ar';
  const currentEditingScript = scripts.find((s) => s.id === editingId);
  const scriptInputs = compilePreview.evaluated.inputs ?? [];
  const strategyReport = compilePreview.evaluated.strategyReport;

  const insertSnippet = (snippet: string) => {
    setActiveTab('code');
    const el = textareaRef.current;
    if (!el) {
      setCode((c) => `${c}\n${snippet}`);
      return;
    }
    const start = el.selectionStart ?? code.length;
    const end = el.selectionEnd ?? code.length;
    const next = code.slice(0, start) + snippet + code.slice(end);
    setCode(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 15);
  };

  const handleSave = (applyToChart: boolean) => {
    if (!compilePreview.ok) {
      setConsoleOpen(true);
      setActiveTab('code');
      return;
    }
    const finalName = compilePreview.evaluated.name || name.trim() || t(lang, 'untitledScript');
    const saved: PineScriptItem = {
      id: editingId || `pine_${Date.now()}`,
      name: finalName,
      description,
      code,
      inputValues,
      overlay: compilePreview.evaluated.overlay,
      enabled: applyToChart ? true : enabled,
      visibility,
      scriptCategory,
      author: authorName || user?.displayName || undefined,
      authorId: user?.uid,
      publishedId: currentEditingScript?.publishedId,
      category: 'user',
      updatedAt: Date.now(),
    };
    setName(finalName);
    if (applyToChart) setEnabled(true);
    onSaveScript(saved, applyToChart);
    if (applyToChart) onClose();
  };

  const handleConfirmPublish = async (targetVisibility: IndicatorVisibility) => {
    setPublishError(null);
    if (!compilePreview.ok) {
      setConsoleOpen(true);
      setPublishSheetOpen(false);
      return;
    }

    const finalName = name.trim() || compilePreview.evaluated.name || t(lang, 'untitledScript');
    const finalScript: PineScriptItem = {
      id: editingId || `pine_${Date.now()}`,
      name: finalName,
      description,
      code,
      inputValues,
      overlay: compilePreview.evaluated.overlay,
      enabled: true,
      visibility: targetVisibility,
      scriptCategory,
      author: authorName.trim() || user?.displayName || 'Trader',
      authorId: user?.uid,
      publishedId: currentEditingScript?.publishedId,
      category: 'user',
      updatedAt: Date.now(),
    };

    if (!user && targetVisibility === 'private') {
      setVisibility('private');
      setEnabled(true);
      onSaveScript(finalScript, true);
      setPublishSheetOpen(false);
      onClose();
      return;
    }

    setIsPublishing(true);
    try {
      if (!user) {
        await onSignIn();
      }
      await onPublishScript({
        script: finalScript,
        visibility: targetVisibility,
        description,
        scriptCategory,
        authorName: authorName.trim() || user?.displayName || 'Trader',
        applyToChart: true,
      });
      setVisibility(targetVisibility);
      setEnabled(true);
      setPublishSheetOpen(false);
      onClose();
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Failed to publish');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCreateNew = () => {
    const freshId = `pine_${Date.now()}`;
    setEditingId(freshId);
    setName(t(lang, 'untitledScript'));
    setDescription('');
    setCode(DEFAULT_STARTER_PINE_CODE);
    setInputValues({});
    setEnabled(true);
    setVisibility('private');
    setScriptCategory('trend');
    setMenuOpen(false);
    setScriptPickerOpen(false);
    setActiveTab('code');
  };

  const visibilityIcon =
    visibility === 'public_protected' ? (
      <Shield className="w-3.5 h-3.5 text-amber-500 shrink-0" />
    ) : visibility === 'public_open' ? (
      <Globe className="w-3.5 h-3.5 text-[#089981] shrink-0" />
    ) : (
      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
    );

  // Equity curve SVG path for Strategy Tester
  const renderEquityCurve = () => {
    if (!strategyReport || strategyReport.equityCurve.length < 2) return null;
    const eq = strategyReport.equityCurve.filter((v) => Number.isFinite(v));
    if (eq.length < 2) return null;
    const minE = Math.min(...eq);
    const maxE = Math.max(...eq);
    const span = Math.max(maxE - minE, 1);
    const w = 600;
    const h = 110;
    const pts = eq
      .map((v, idx) => {
        const x = (idx / (eq.length - 1)) * w;
        const y = h - 8 - ((v - minE) / span) * (h - 16);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const isUp = strategyReport.netProfit >= 0;
    const stroke = isUp ? '#089981' : '#F23645';
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28 overflow-visible">
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinejoin="round"
          points={pts}
        />
      </svg>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="relative w-full sm:max-w-4xl bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col h-[92vh] sm:h-[86vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Top Bar */}
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-200 dark:border-[#1E2638] shrink-0 gap-2">
          <div className="flex items-center gap-1 relative shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title={t(lang, 'templatesLabel')}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleSave(false)}
              title={t(lang, 'saveScript')}
              className="p-1.5 rounded-lg text-[#2962FF] hover:bg-[#2962FF]/10 cursor-pointer"
            >
              <CloudUpload className="w-4 h-4" />
            </button>

            {/* Templates & Script Actions Dropdown */}
            {menuOpen && (
              <div className="absolute top-full start-0 mt-1.5 w-72 rounded-xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] shadow-2xl p-1.5 z-40 space-y-1">
                <button
                  type="button"
                  onClick={handleCreateNew}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2962FF] hover:bg-[#2962FF]/10 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t(lang, 'newScript')}</span>
                </button>
                <div className="px-2.5 pt-1.5 pb-0.5 text-[11px] font-semibold text-slate-400">
                  {t(lang, 'templatesLabel')}
                </div>
                {PINE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setCode(tpl.code);
                      setInputValues({});
                      setMenuOpen(false);
                      setActiveTab('code');
                    }}
                    className="w-full text-start px-2.5 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                  >
                    {isRtl ? tpl.nameAr : tpl.nameEn}
                  </button>
                ))}
                {currentEditingScript && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteScript(currentEditingScript);
                      setMenuOpen(false);
                      onClose();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#F23645] hover:bg-red-500/10 cursor-pointer border-t border-slate-200 dark:border-[#1E2638] mt-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t(lang, 'delete')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Script Selector + Title */}
          <div className="relative flex-1 min-w-0 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setScriptPickerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1A2130] text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 max-w-full cursor-pointer"
            >
              {visibilityIcon}
              <span className="truncate">{name || t(lang, 'untitledScript')}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {scriptPickerOpen && (
              <div className="absolute top-full mt-1.5 w-64 rounded-xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] shadow-2xl p-2 z-40 space-y-1">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t(lang, 'untitledScript')}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                />
                {scripts.length > 0 && (
                  <div className="max-h-40 overflow-y-auto pt-1 space-y-0.5">
                    {scripts.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setEditingId(sc.id);
                          setName(sc.name);
                          setDescription(sc.description ?? '');
                          setCode(sc.code);
                          setInputValues(sc.inputValues ?? {});
                          setEnabled(sc.enabled);
                          setVisibility(sc.visibility ?? 'private');
                          setScriptCategory(sc.scriptCategory ?? 'trend');
                          setScriptPickerOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 text-start px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                          sc.id === editingId
                            ? 'bg-[#2962FF]/10 text-[#2962FF] font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                        }`}
                      >
                        <span className="truncate">{sc.name}</span>
                        {sc.visibility === 'public_protected' ? (
                          <Shield className="w-3 h-3 text-amber-500 shrink-0" />
                        ) : sc.visibility === 'public_open' ? (
                          <Globe className="w-3 h-3 text-[#089981] shrink-0" />
                        ) : (
                          <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Publish / Protect + Add to Chart */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPublishError(null);
                setPublishSheetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#171E2C] hover:border-[#2962FF] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5 text-[#2962FF]" />
              <span className="hidden sm:inline">{t(lang, 'publishIndicatorBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>
                {enabled && currentEditingScript
                  ? t(lang, 'updateOnChart')
                  : t(lang, 'addToChart')}
              </span>
            </button>
          </div>
        </div>

        {/* IDE Workspace Tabs */}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50/80 dark:bg-[#0E131D] border-b border-slate-200 dark:border-[#1E2638] overflow-x-auto shrink-0">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'code' as IdeMainTab, label: t(lang, 'ideTabCode'), icon: <Code2 className="w-3.5 h-3.5" /> },
                {
                  id: 'inputs' as IdeMainTab,
                  label: `${t(lang, 'ideTabInputs')}${scriptInputs.length > 0 ? ` (${scriptInputs.length})` : ''}`,
                  icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
                },
                {
                  id: 'strategy' as IdeMainTab,
                  label: `${t(lang, 'ideTabStrategy')}${strategyReport ? ` (${strategyReport.totalTrades})` : ''}`,
                  icon: <TrendingUp className="w-3.5 h-3.5" />,
                },
                { id: 'docs' as IdeMainTab, label: t(lang, 'ideTabDocs'), icon: <BookOpen className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-[#171E2C] text-[#2962FF] border border-slate-200 dark:border-[#242E42] shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
            <span className="font-mono-tabular font-semibold text-[#2962FF] dark:text-sky-400">
              NexScript v{compilePreview.evaluated.version ?? 6}
            </span>
            <span aria-hidden="true">·</span>
            <span>{symbol}</span>
            <span aria-hidden="true">·</span>
            <span>{timeframe}</span>
            {compilePreview.executionMs !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular tabular-nums">
                  {compilePreview.executionMs}ms
                </span>
              </>
            )}
          </div>
        </div>

        {/* Tab 1: Syntax-Highlighted Code Editor */}
        {activeTab === 'code' && (
          <>
            <div
              dir="ltr"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-[#0B0E14] border-b border-slate-200 dark:border-[#1E2638] overflow-x-auto shrink-0"
            >
              {SNIPPETS.map((sn) => (
                <button
                  key={sn}
                  type="button"
                  onClick={() => insertSnippet(sn)}
                  className="px-2 py-0.5 rounded bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] text-[11px] font-mono-tabular text-slate-700 dark:text-slate-300 hover:border-[#2962FF] hover:text-[#2962FF] whitespace-nowrap cursor-pointer shrink-0"
                >
                  {sn}
                </button>
              ))}
            </div>

            <CodeEditor
              value={code}
              onChange={setCode}
              errorLine={compilePreview.errorLine}
              hasError={!compilePreview.ok}
              onCursorChange={setCursorPos}
              onRunShortcut={() => handleSave(true)}
              editorRef={textareaRef}
            />
          </>
        )}

        {/* Tab 2: Live Dynamic Inputs Form */}
        {activeTab === 'inputs' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {scriptInputs.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <SlidersHorizontal className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  {t(lang, 'noInputsHint')}
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {t(lang, 'ideTabInputs')}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setInputValues({})}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1E2638] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#2962FF] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t(lang, 'resetInputsBtn')}</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-[#1E2638] border border-slate-200 dark:border-[#1E2638] rounded-xl overflow-hidden">
                  {scriptInputs.map((inp) => {
                    const curVal =
                      inputValues[inp.id] !== undefined ? inputValues[inp.id] : inp.value;
                    return (
                      <div
                        key={inp.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-white dark:bg-[#0E131D]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {inp.title}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-tabular">
                            {inp.type}
                          </div>
                          {inp.tooltip && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {inp.tooltip}
                            </div>
                          )}
                        </div>

                        {inp.type === 'bool' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setInputValues((prev) => ({ ...prev, [inp.id]: !curVal }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
                              curVal
                                ? 'bg-[#089981] border-[#089981] text-white'
                                : 'bg-slate-100 dark:bg-[#171E2C] border-slate-200 dark:border-[#242E42] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {curVal ? 'ON' : 'OFF'}
                          </button>
                        ) : inp.type === 'color' ? (
                          <input
                            type="color"
                            value={String(curVal || '#2962FF').slice(0, 7)}
                            onChange={(e) =>
                              setInputValues((prev) => ({ ...prev, [inp.id]: e.target.value }))
                            }
                            className="w-12 h-8 rounded border border-slate-200 dark:border-[#242E42] bg-transparent cursor-pointer"
                          />
                        ) : inp.type === 'source' ||
                          inp.type === 'timeframe' ||
                          (inp.options && inp.options.length > 0) ? (
                          <select
                            value={String(curVal)}
                            onChange={(e) =>
                              setInputValues((prev) => ({ ...prev, [inp.id]: e.target.value }))
                            }
                            className="px-3 py-1.5 rounded-lg text-xs font-mono-tabular bg-slate-50 dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] text-slate-900 dark:text-slate-100"
                          >
                            {(
                              inp.options ??
                              (inp.type === 'timeframe'
                                ? ['', '1', '5', '15', '30', '60', '240', 'D', 'W', 'M']
                                : ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'])
                            ).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt || 'Chart'}
                              </option>
                            ))}
                          </select>
                        ) : inp.type === 'int' || inp.type === 'float' || inp.type === 'price' || inp.type === 'time' ? (
                          <div className="flex items-center gap-2">
                            {inp.minval !== undefined && inp.maxval !== undefined && (
                              <input
                                type="range"
                                min={inp.minval}
                                max={inp.maxval}
                                step={inp.step ?? (inp.type === 'int' ? 1 : 0.1)}
                                value={Number(curVal)}
                                onChange={(e) =>
                                  setInputValues((prev) => ({
                                    ...prev,
                                    [inp.id]: Number(e.target.value),
                                  }))
                                }
                                className="w-28 accent-[#2962FF]"
                              />
                            )}
                            <input
                              type="number"
                              min={inp.minval}
                              max={inp.maxval}
                              step={inp.step ?? (inp.type === 'int' ? 1 : 0.1)}
                              value={Number(curVal)}
                              onChange={(e) => {
                                const n = Number(e.target.value);
                                if (Number.isFinite(n)) {
                                  setInputValues((prev) => ({ ...prev, [inp.id]: n }));
                                }
                              }}
                              className="w-24 px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular tabular-nums bg-slate-50 dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] text-slate-900 dark:text-slate-100"
                            />
                          </div>
                        ) : inp.type === 'text_area' ? (
                          <textarea
                            rows={2}
                            value={String(curVal)}
                            onChange={(e) =>
                              setInputValues((prev) => ({ ...prev, [inp.id]: e.target.value }))
                            }
                            className="w-56 px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] text-slate-900 dark:text-slate-100 resize-none"
                          />
                        ) : (
                          <input
                            type="text"
                            value={String(curVal)}
                            onChange={(e) =>
                              setInputValues((prev) => ({ ...prev, [inp.id]: e.target.value }))
                            }
                            className="w-44 px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] text-slate-900 dark:text-slate-100"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab 3: Strategy Tester Backtest Report */}
        {activeTab === 'strategy' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {!strategyReport ? (
              <div className="py-12 text-center space-y-2">
                <TrendingUp className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  {t(lang, 'noStrategyHint')}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0E131D]">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t(lang, 'netProfit')}
                    </div>
                    <div
                      dir="ltr"
                      className={`text-sm font-bold font-mono-tabular tabular-nums mt-1 ${
                        strategyReport.netProfit >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                      }`}
                    >
                      {strategyReport.netProfit >= 0 ? '+' : ''}
                      {strategyReport.netProfit.toFixed(2)} ({strategyReport.netProfitPct.toFixed(2)}%)
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0E131D]">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t(lang, 'winRate')}
                    </div>
                    <div
                      dir="ltr"
                      className="text-sm font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1"
                    >
                      {strategyReport.winRate.toFixed(1)}%
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0E131D]">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t(lang, 'profitFactor')}
                    </div>
                    <div
                      dir="ltr"
                      className="text-sm font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1"
                    >
                      {strategyReport.profitFactor.toFixed(2)}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0E131D]">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t(lang, 'maxDrawdown')}
                    </div>
                    <div
                      dir="ltr"
                      className="text-sm font-bold font-mono-tabular tabular-nums text-[#F23645] mt-1"
                    >
                      -{strategyReport.maxDrawdown.toFixed(2)} ({strategyReport.maxDrawdownPct.toFixed(2)}%)
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0E131D]">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t(lang, 'totalTrades')}
                    </div>
                    <div
                      dir="ltr"
                      className="text-sm font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1"
                    >
                      {strategyReport.totalTrades} ({strategyReport.winningTrades}W / {strategyReport.losingTrades}L)
                    </div>
                  </div>
                </div>

                {/* Equity Curve */}
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/60 dark:bg-[#0E131D] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {t(lang, 'equityCurveLabel')}
                    </span>
                    <span dir="ltr" className="font-mono-tabular tabular-nums text-slate-500 dark:text-slate-400">
                      {strategyReport.initialCapital.toFixed(0)} → {strategyReport.finalEquity.toFixed(2)}
                    </span>
                  </div>
                  {renderEquityCurve()}
                </div>

                {/* Trades Table */}
                <div className="border border-slate-200 dark:border-[#1E2638] rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#0E131D] border-b border-slate-200 dark:border-[#1E2638] text-xs font-bold text-slate-800 dark:text-slate-100">
                    {t(lang, 'tradesHistoryLabel')}
                  </div>
                  <div className="max-h-56 overflow-y-auto overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50/70 dark:bg-[#0B0E14] text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="px-3 py-2 text-start font-semibold">#</th>
                          <th className="px-3 py-2 text-start font-semibold">{t(lang, 'directionLabel')}</th>
                          <th className="px-3 py-2 text-end font-semibold">{t(lang, 'entryPriceLabel')}</th>
                          <th className="px-3 py-2 text-end font-semibold">{t(lang, 'exitPriceLabel')}</th>
                          <th className="px-3 py-2 text-end font-semibold">{t(lang, 'pnlColLabel')}</th>
                          <th className="px-3 py-2 text-start font-semibold">{t(lang, 'reasonColLabel')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-[#1E2638]">
                        {strategyReport.trades.slice(-60).reverse().map((tr, i) => (
                          <tr key={tr.id} className="hover:bg-slate-50 dark:hover:bg-[#171E2C]">
                            <td className="px-3 py-2 font-mono-tabular tabular-nums text-slate-400">
                              {strategyReport.trades.length - i}
                            </td>
                            <td className="px-3 py-2 font-semibold">
                              <span
                                className={
                                  tr.direction === 'long' ? 'text-[#2962FF]' : 'text-[#EC4899]'
                                }
                              >
                                {tr.direction.toUpperCase()}
                              </span>
                            </td>
                            <td dir="ltr" className="px-3 py-2 text-end font-mono-tabular tabular-nums text-slate-700 dark:text-slate-200">
                              {tr.entryPrice.toFixed(2)}
                            </td>
                            <td dir="ltr" className="px-3 py-2 text-end font-mono-tabular tabular-nums text-slate-700 dark:text-slate-200">
                              {tr.exitPrice.toFixed(2)}
                            </td>
                            <td
                              dir="ltr"
                              className={`px-3 py-2 text-end font-mono-tabular tabular-nums font-bold ${
                                tr.pnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                              }`}
                            >
                              {tr.pnl >= 0 ? '+' : ''}
                              {tr.pnl.toFixed(2)} ({tr.pnlPct.toFixed(2)}%)
                            </td>
                            <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                              {tr.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab 4: Searchable Language Command Reference */}
        {activeTab === 'docs' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="p-3 border-b border-slate-200 dark:border-[#1E2638] space-y-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder={t(lang, 'searchDocsPlaceholder')}
                  className="w-full ps-8 pe-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'all', label: t(lang, 'docCatAll') },
                    { id: 'ta', label: t(lang, 'docCatTa') },
                    { id: 'inputs', label: t(lang, 'docCatInputs') },
                    { id: 'plotting', label: t(lang, 'docCatPlotting') },
                    { id: 'drawings', label: t(lang, 'docCatDrawings') },
                    { id: 'strategy', label: t(lang, 'docCatStrategy') },
                    { id: 'market', label: t(lang, 'docCatMarket') },
                    { id: 'utils', label: t(lang, 'docCatUtils') },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setDocCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                      docCategory === cat.id
                        ? 'bg-[#2962FF] border-[#2962FF] text-white'
                        : 'bg-slate-50 dark:bg-[#0B0E14] border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-[#1E2638]">
              {filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3.5 hover:bg-slate-50/70 dark:hover:bg-[#151C2C]/60 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div dir="ltr" className="text-xs font-bold font-mono-tabular text-[#2962FF] dark:text-sky-400">
                      {doc.signature}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {isRtl ? doc.descAr : doc.descEn}
                    </p>
                    <div
                      dir="ltr"
                      className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-[#0B0E14] px-2.5 py-1 rounded-lg inline-block max-w-full overflow-x-auto"
                    >
                      {doc.example}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => insertSnippet(doc.insertText)}
                    className="px-3 py-1.5 rounded-lg bg-[#2962FF]/10 hover:bg-[#2962FF] text-[#2962FF] hover:text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
                  >
                    {t(lang, 'insertCmdBtn')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Collapsible Pine Console Output */}
        {consoleOpen && (
          <div className="border-t border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0E131D] px-3.5 py-2.5 max-h-32 overflow-y-auto shrink-0 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>{t(lang, 'pineConsole')}</span>
              {compilePreview.ok ? (
                <span className="inline-flex items-center gap-1 text-[#089981]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t(lang, 'scriptCompiledOk')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#F23645]">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {compilePreview.errorMessage}
                </span>
              )}
            </div>
            <div dir="ltr" className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
              {compilePreview.logs.map((lg, idx) => (
                <div key={idx}>{lg}</div>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Status Bar */}
        <div className="flex items-center justify-between px-3.5 py-2 border-t border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#121722] text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-mono-tabular tabular-nums">
              {t(lang, 'lineLabel')} {cursorPos.line}, {t(lang, 'colLabel')} {cursorPos.col}
            </span>
            {compilePreview.ok ? (
              <span className="inline-flex items-center gap-1 text-[#089981] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t(lang, 'scriptCompiledOk')}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#F23645] font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>L{compilePreview.errorLine}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPublishSheetOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#171E2C] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {visibilityIcon}
              <span>
                {visibility === 'public_protected'
                  ? t(lang, 'protectedSourceBadge')
                  : visibility === 'public_open'
                    ? t(lang, 'openSourceBadge')
                    : t(lang, 'privateVaultBadge')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setConsoleOpen((v) => !v)}
              title={t(lang, 'pineConsole')}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                consoleOpen
                  ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                  : 'border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Publish & Protection Sheet Overlay */}
        {publishSheetOpen && (
          <div className="absolute inset-0 z-30 bg-white dark:bg-[#121722] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#1E2638] shrink-0">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#2962FF]" />
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  {t(lang, 'publishSheetTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPublishSheetOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {!user && (
                <div className="p-3 rounded-xl border border-[#2962FF]/30 bg-[#2962FF]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {t(lang, 'signInToPublishHint')}
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{t(lang, 'signInWithGoogle')}</span>
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(lang, 'untitledScript')}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(lang, 'visibilityLabel')}
                </label>

                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      {
                        id: 'private' as IndicatorVisibility,
                        title: t(lang, 'visPrivateTitle'),
                        desc: t(lang, 'visPrivateDesc'),
                        icon: <Lock className="w-4 h-4 text-slate-500 dark:text-slate-300" />,
                        accent: 'border-[#2962FF] bg-[#2962FF]/10',
                      },
                      {
                        id: 'public_protected' as IndicatorVisibility,
                        title: t(lang, 'visProtectedTitle'),
                        desc: t(lang, 'visProtectedDesc'),
                        icon: <Shield className="w-4 h-4 text-amber-500" />,
                        accent: 'border-amber-500 bg-amber-500/10',
                      },
                      {
                        id: 'public_open' as IndicatorVisibility,
                        title: t(lang, 'visOpenTitle'),
                        desc: t(lang, 'visOpenDesc'),
                        icon: <Globe className="w-4 h-4 text-[#089981]" />,
                        accent: 'border-[#089981] bg-[#089981]/10',
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = visibility === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setVisibility(opt.id)}
                        className={`w-full text-start p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                          selected
                            ? opt.accent
                            : 'border-slate-200 dark:border-[#1E2638] hover:bg-slate-50 dark:hover:bg-[#171E2C]'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">{opt.icon}</div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {opt.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(lang, 'scriptCategoryLabel')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'trend', label: t(lang, 'catTrendOpt') },
                      { id: 'momentum', label: t(lang, 'catMomentumOpt') },
                      { id: 'volatility', label: t(lang, 'catVolatilityOpt') },
                      { id: 'volume', label: t(lang, 'catVolumeOpt') },
                      { id: 'strategy', label: t(lang, 'catStrategyOpt') },
                    ] as { id: IndicatorScriptCategory; label: string }[]
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setScriptCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        scriptCategory === cat.id
                          ? 'bg-[#2962FF] border-[#2962FF] text-white'
                          : 'bg-slate-50 dark:bg-[#0B0E14] border-slate-200 dark:border-[#1E2638] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(lang, 'indicatorDescLabel')}
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t(lang, 'indicatorDescPlaceholder')}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2962FF] resize-none"
                />
              </div>

              {visibility !== 'private' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t(lang, 'authorNameLabel')}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                  />
                </div>
              )}

              {publishError && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[#F23645]">
                  {publishError}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14] flex flex-col sm:flex-row gap-2 shrink-0">
              {currentEditingScript?.publishedId && (
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={() => handleConfirmPublish('private')}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#1E2638] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#171E2C] cursor-pointer disabled:opacity-50"
                >
                  {t(lang, 'unpublishToPrivate')}
                </button>
              )}

              <button
                type="button"
                disabled={isPublishing}
                onClick={() => handleConfirmPublish(visibility)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {visibility === 'private' ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : visibility === 'public_protected' ? (
                  <Shield className="w-3.5 h-3.5" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>
                  {isPublishing
                    ? t(lang, 'publishingBusy')
                    : visibility === 'private'
                      ? t(lang, 'savePrivateAction')
                      : currentEditingScript?.publishedId
                        ? t(lang, 'updatePublishedAction')
                        : t(lang, 'publishNowAction')}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
