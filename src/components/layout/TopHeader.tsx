import React from 'react';
import { Search } from 'lucide-react';
import type { Language, WorkspaceTab } from '../../types/market';
import { t } from '../../i18n/translations';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { M5BrandMark } from '../common/M5BrandMark';

interface TopHeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenSearch: () => void;
  lang: Language;
}

export const TopHeader: React.FC<TopHeaderProps> = React.memo(({
  activeTab,
  onSelectTab,
  onOpenSearch,
  lang,
}) => {
  const navItems: { id: WorkspaceTab; label: string }[] = [
    { id: 'charts', label: t(lang, 'navCharts') },
    { id: 'markets', label: t(lang, 'navMarkets') },
    { id: 'community', label: t(lang, 'navCommunity') },
    { id: 'alerts', label: t(lang, 'navAlerts') },
    { id: 'insights', label: t(lang, 'navInsights') },
  ];

  return (
    <header className="hidden md:flex h-11 xl:h-12 shrink-0 border-b border-slate-200 dark:border-[#1B2845] bg-white dark:bg-[#060A13] px-3 md:px-4 xl:px-6 items-center justify-between gap-3 md:gap-4 xl:gap-8">
      {/* Zone 1: Single-line Brand Lockup */}
      <button
        type="button"
        onClick={() => onSelectTab('charts')}
        className="inline-flex items-center gap-2 text-base md:text-lg xl:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2962FF] rounded-lg"
        style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
      >
        <M5BrandMark size="xs" />
        <span>M-5</span>
      </button>

      {/* Zone 2: Concise single-line navigation links */}
      <nav aria-label="Primary" className="flex items-center gap-4 md:gap-5 xl:gap-7 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-3 xl:py-3.5 text-xs xl:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none ${
                isActive
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
              {isActive && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#2962FF] shadow-[0_0_8px_#2962FF]" />}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Install CTA + Search CTA */}
      <div className="flex items-center gap-2 shrink-0">
        <PWAInstallButton lang={lang} variant="header" />
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-2 px-3 xl:px-4 py-1.5 xl:py-2 text-xs font-semibold text-white bg-[#2962FF] hover:bg-[#1E53E5] rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2962FF] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#060A13]"
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span>{t(lang, 'searchSymbols')}</span>
          <kbd
            dir="ltr"
            className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-white/15 text-white/90 rounded"
          >
            Ctrl+K
          </kbd>
        </button>
      </div>
    </header>
  );
});
