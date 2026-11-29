import { BookOpen, Play, RotateCcw, Square, Tv } from 'lucide-react';
import type { Lang, MainSection } from '../types/boxing';
import { BRAND_ASSETS } from '../data/boxingData';

interface TopBarProps {
  lang: Lang;
  section: MainSection;
  onSelectSection: (s: MainSection) => void;
  sessionRunning: boolean;
  onToggleSession: () => void;
  onResetSession: () => void;
  onOpenGuide: () => void;
  tvMode: boolean;
  onToggleTvMode: () => void;
}

export function TopBar({
  lang,
  section,
  onSelectSection,
  sessionRunning,
  onToggleSession,
  onResetSession,
  onOpenGuide,
  tvMode,
  onToggleTvMode,
}: TopBarProps) {
  const navItems: { id: MainSection; labelAr: string; labelEn: string }[] = [
    { id: 'arena', labelAr: 'الحلبة', labelEn: 'Arena' },
    { id: 'interactive', labelAr: 'التفاعل', labelEn: 'Interactive' },
    { id: 'combos', labelAr: 'الكومبو', labelEn: 'Combos' },
    { id: 'sparring', labelAr: 'اسبارنج', labelEn: 'Sparring' },
    { id: 'headfoot', labelAr: 'الرأس والقدمين', labelEn: 'Head & Foot' },
    { id: 'studio', labelAr: 'الملاكم والضبط', labelEn: 'Studio & Setup' },
  ];

  return (
    <header className="h-14 md:h-16 w-full shrink-0 border-b border-white/[0.08] bg-[#0B0E13] px-3 sm:px-5 md:px-7 flex items-center justify-between gap-2 md:gap-6 z-30">
      {/* Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectSection('arena')}
        className="flex items-center gap-2 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] rounded-md cursor-pointer"
      >
        <img
          src={BRAND_ASSETS.logo}
          alt="RingPulse"
          className="h-7 w-7 md:h-8 md:w-8 rounded-md object-cover border border-white/10"
        />
        <span className="font-display text-lg md:text-xl font-bold tracking-wide text-white">
          RINGPULSE
        </span>
      </button>

      {/* Desktop Navigation */}
      <nav
        aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
        className="hidden lg:flex items-center gap-5"
      >
        {navItems.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`relative py-2 text-xs xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {lang === 'ar' ? item.labelAr : item.labelEn}
              {active && <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#DC2626]" />}
            </button>
          );
        })}
      </nav>

      {/* Right Actions: TV Cast + Guide + Reset + Start/Stop */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleTvMode}
          title={lang === 'ar' ? 'وضع التلفاز (ملء الشاشة)' : 'TV Cast Fullscreen'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
            tvMode
              ? 'bg-[#38BDF8] border-[#7DD3FC] text-[#090B0E]'
              : 'bg-[#151A24] hover:bg-[#1E2534] border-white/10 text-[#38BDF8]'
          }`}
        >
          <Tv className="w-3.5 h-3.5" />
          <span>TV</span>
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          title={lang === 'ar' ? 'دليل التدريب' : 'Training Guide'}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-semibold text-[#E2E8F0] whitespace-nowrap cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#F59E0B]" />
          <span className="hidden sm:inline">{lang === 'ar' ? 'الدليل' : 'Guide'}</span>
        </button>

        <button
          type="button"
          onClick={onResetSession}
          title={lang === 'ar' ? 'إعادة الجولة' : 'Reset Round'}
          aria-label={lang === 'ar' ? 'إعادة الجولة' : 'Reset Round'}
          className="p-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleSession}
          className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            sessionRunning
              ? 'bg-[#272B36] text-white hover:bg-[#323745] border border-white/15'
              : 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
          }`}
        >
          {sessionRunning ? (
            <Square className="w-3.5 h-3.5 fill-current" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current" />
          )}
          <span>
            {sessionRunning
              ? lang === 'ar'
                ? 'إيقاف'
                : 'Stop'
              : lang === 'ar'
              ? 'ابدأ'
              : 'Start'}
          </span>
        </button>
      </div>
    </header>
  );
}
