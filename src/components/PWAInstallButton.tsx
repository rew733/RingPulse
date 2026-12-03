import { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { Lang } from '../types/boxing';

interface PWAInstallButtonProps {
  lang: Lang;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4 text-[#EF1F1F]" />
        <span>{lang === 'ar' ? 'تثبيت التطبيق على جهازك' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <Share className="w-4 h-4 text-[#EF1F1F]" />
          <span>{lang === 'ar' ? 'تثبيت على آيفون' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E2E8F0] p-6 text-[#0B0D11] shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-extrabold">
                  {lang === 'ar' ? 'تثبيت RingPulse على آيفون' : 'Install RingPulse on iOS'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0B0D11] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-xs sm:text-sm text-[#475569] leading-relaxed list-decimal list-inside">
                <li>
                  {lang === 'ar'
                    ? 'اضغط على زر المشاركة (Share) أسفل متصفح Safari.'
                    : 'Tap the Share button in the Safari toolbar.'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).'
                    : 'Scroll down and tap "Add to Home Screen".'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'اضغط «إضافة» لتشغيل التطبيق بملء الشاشة وبدون إنترنت.'
                    : 'Tap "Add" to launch full-screen and train offline.'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[42px] rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-xs font-bold text-white transition-colors cursor-pointer"
              >
                {lang === 'ar' ? 'فهمت' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

interface OfflineBannerProps {
  lang: Lang;
  hidden?: boolean;
}

export function OfflineBanner({ lang, hidden }: OfflineBannerProps) {
  const isOnline = useOnlineStatus();
  if (isOnline || hidden) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#0B0D11] border border-white/15 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
      <span>
        {lang === 'ar'
          ? 'وضع عدم الاتصال — جميع التدريبات المحلية تعمل طبيعياً'
          : 'Offline mode — all local workouts remain ready'}
      </span>
    </div>
  );
}
