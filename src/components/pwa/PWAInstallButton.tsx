import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import type { Language } from '../../types/market';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const labelInstall = lang === 'ar' ? 'تثبيت التطبيق' : 'Install App';
  const labelInstallIOS = lang === 'ar' ? 'تثبيت على iPhone' : 'Install on iOS';

  if (variant === 'card') {
    if (!isInstallable && !isIOS) {
      // Also allow opening quick install instructions from menu when browser hasn't fired prompt yet
      return (
        <>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="w-full rounded-3xl bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] p-4 flex items-center justify-between gap-3 hover:border-[#2962FF]/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#2962FF]/10 text-[#2962FF] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="text-start">
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {labelInstall}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'ar'
                    ? 'ثبّت NexTick كتطبيق مستقل على جهازك'
                    : 'Install NexTick as a standalone app'}
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#2962FF] shrink-0" />
          </button>

          {showGuide && (
            <InstallGuideModal
              lang={lang}
              isIOS={false}
              onClose={() => setShowGuide(false)}
            />
          )}
        </>
      );
    }

    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (isInstallable) {
              void install();
            } else {
              setShowGuide(true);
            }
          }}
          className="w-full rounded-3xl bg-gradient-to-r from-[#2962FF] to-indigo-600 text-white p-4 flex items-center justify-between gap-3 shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div className="text-start">
              <div className="text-sm font-bold">
                {isIOS ? labelInstallIOS : labelInstall}
              </div>
              <div className="text-[11px] text-white/80">
                {lang === 'ar'
                  ? 'تشغيل سريع بملء الشاشة على هاتفك أو حاسوبك'
                  : 'Launch full-screen directly from your home screen'}
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-white/20 text-xs font-bold shrink-0">
            {lang === 'ar' ? 'تثبيت' : 'Install'}
          </span>
        </button>

        {showGuide && (
          <InstallGuideModal
            lang={lang}
            isIOS={isIOS}
            onClose={() => setShowGuide(false)}
          />
        )}
      </>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 xl:py-2 text-xs font-semibold text-[#2962FF] dark:text-sky-400 bg-[#2962FF]/10 hover:bg-[#2962FF]/15 border border-[#2962FF]/25 rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{labelInstall}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#263047] hover:bg-slate-100 dark:hover:bg-[#161D2B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{labelInstallIOS}</span>
        </button>

        {showGuide && (
          <InstallGuideModal
            lang={lang}
            isIOS={true}
            onClose={() => setShowGuide(false)}
          />
        )}
      </>
    );
  }

  return null;
};

const InstallGuideModal: React.FC<{
  lang: Language;
  isIOS: boolean;
  onClose: () => void;
}> = ({ lang, isIOS, onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    onClick={onClose}
  >
    <div
      className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] p-5 shadow-2xl space-y-3"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          {isIOS
            ? lang === 'ar'
              ? 'التثبيت على iPhone / iPad'
              : 'Install on iPhone / iPad'
            : lang === 'ar'
            ? 'تثبيت تطبيق NexTick'
            : 'Install NexTick App'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isIOS ? (
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {lang === 'ar' ? (
            <>
              1. اضغط على زر <strong>المشاركة (Share)</strong> في متصفح Safari.<br />
              2. اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم اضغط <strong>إضافة</strong>.
            </>
          ) : (
            <>
              1. Tap the <strong>Share</strong> button in Safari toolbar.<br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </>
          )}
        </p>
      ) : (
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {lang === 'ar' ? (
            <>
              1. افتح الموقع في متصفح <strong>Chrome</strong> أو <strong>Edge</strong>.<br />
              2. اضغط على قائمة النقاط الثلاث (⋮) بالأعلى واختر <strong>تثبيت التطبيق / إضافة إلى الشاشة الرئيسية</strong> ← ثم <strong>تثبيت</strong>.
            </>
          ) : (
            <>
              1. Open this site in <strong>Chrome</strong> or <strong>Edge</strong>.<br />
              2. Tap the browser menu (⋮) and choose <strong>Install app / Add to Home screen</strong>.
            </>
          )}
        </p>
      )}

      <button
        type="button"
        onClick={onClose}
        className="w-full h-10 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold cursor-pointer"
      >
        {lang === 'ar' ? 'حسناً' : 'Got it'}
      </button>
    </div>
  </div>
);
