import { BookOpen, Play, RotateCcw, Square, Tv, Zap } from 'lucide-react';
import { BRAND_ASSETS } from '../data/boxingData';
import type { ExtrasSubTab, Lang, MainSection } from '../types/boxing';

interface TopBarProps {
  lang: Lang;
  section: MainSection;
  extrasSubTab: ExtrasSubTab;
  onSelectHome: () => void;
  onSelectWorkouts: () => void;
  onSelectCalendar: () => void;
  onSelectMe: () => void;
  onSelectMore: () => void;
  sessionRunning: boolean;
  onToggleSession: () => void;
  onResetSession: () => void;
  onOpenGuide: () => void;
  tvMode: boolean;
  onToggleTvMode: () => void;
  xp: number;
  liveSessionXp: number;
  tierColor: string;
}

export function TopBar({
  lang,
  section,
  extrasSubTab,
  onSelectHome,
  onSelectWorkouts,
  onSelectCalendar,
  onSelectMe,
  onSelectMore,
  sessionRunning,
  onToggleSession,
  onResetSession,
  onOpenGuide,
  tvMode,
  onToggleTvMode,
  xp,
  liveSessionXp,
  tierColor,
}: TopBarProps) {
  const isWorkoutRoom =
    section === 'arena' ||
    section === 'interactive' ||
    section === 'combos' ||
    section === 'sparring' ||
    section === 'headfoot' ||
    section === 'drills';

  const isCalendarActive = section === 'extras' && extrasSubTab === 'analytics';
  const isMeActive =
    section === 'extras' && (extrasSubTab === 'fightnight' || extrasSubTab === 'formcheck');
  const isMoreActive =
    section === 'studio' ||
    (section === 'extras' &&
      (extrasSubTab === 'splitter' || extrasSubTab === 'protimer' || extrasSubTab === 'fightcamp'));

  const desktopNav: {
    id: string;
    labelAr: string;
    labelEn: string;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'home',
      labelAr: 'الرئيسية',
      labelEn: 'Home',
      active: section === 'home',
      onClick: onSelectHome,
    },
    {
      id: 'workouts',
      labelAr: 'التدريبات',
      labelEn: 'Workouts',
      active: isWorkoutRoom,
      onClick: onSelectWorkouts,
    },
    {
      id: 'calendar',
      labelAr: 'الجدول',
      labelEn: 'Calendar',
      active: isCalendarActive,
      onClick: onSelectCalendar,
    },
    {
      id: 'me',
      labelAr: 'ملفي',
      labelEn: 'Me',
      active: isMeActive,
      onClick: onSelectMe,
    },
    {
      id: 'more',
      labelAr: 'المزيد',
      labelEn: 'More',
      active: isMoreActive,
      onClick: onSelectMore,
    },
  ];

  // Clean centered pure-black brand header on Home (matches HeavyBag PRO visual calm)
  if (section === 'home') {
    return (
      <header className="h-14 w-full shrink-0 bg-black border-b border-white/[0.08] px-4 md:px-8 flex items-center justify-between gap-4 z-30">
        {/* Mobile: Centered Brand Lockup / Desktop: Left Brand */}
        <button
          type="button"
          onClick={onSelectHome}
          className="mx-auto lg:mx-0 flex items-center gap-2 shrink-0 whitespace-nowrap focus-visible:outline-none cursor-pointer"
        >
          <img
            src={BRAND_ASSETS.logo}
            alt="RingPulse Pro"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover ring-1 ring-white/15 shrink-0"
          />
          <span className="flex items-baseline gap-1">
            <span className="font-display italic text-2xl md:text-[26px] font-bold tracking-wide text-white leading-none">
              RINGPULSE
            </span>
            <span className="font-display italic text-2xl md:text-[26px] font-bold tracking-wide text-[#EF1F1F] leading-none">
              PRO
            </span>
          </span>
        </button>

        {/* Desktop 5-Link Clean Nav */}
        <nav
          aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
          className="hidden lg:flex items-center gap-7"
        >
          {desktopNav.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                item.active ? 'text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              {lang === 'ar' ? item.labelAr : item.labelEn}
              {item.active && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#EF1F1F]" />
              )}
            </button>
          ))}
        </nav>

        {/* Desktop Primary Action */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSelectWorkouts}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EF1F1F] hover:bg-[#DC2626] text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{lang === 'ar' ? 'دخول الحلبة' : 'Enter Ring'}</span>
          </button>
        </div>
      </header>
    );
  }

  // Active Training / Sub-Pages Jet-Black Header
  return (
    <header className="h-14 w-full shrink-0 border-b border-white/[0.08] bg-black px-3 sm:px-5 md:px-7 flex items-center justify-between gap-2 md:gap-4 z-30">
      {/* Brand Wordmark */}
      <button
        type="button"
        onClick={onSelectHome}
        className="flex items-center gap-2 shrink-0 whitespace-nowrap focus-visible:outline-none cursor-pointer"
      >
        <img
          src={BRAND_ASSETS.logo}
          alt="RingPulse Pro"
          referrerPolicy="no-referrer"
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover ring-1 ring-white/15 shrink-0"
        />
        <span className="flex items-baseline gap-0.5">
          <span className="font-display italic text-xl md:text-2xl font-bold tracking-wide text-white leading-none">
            RINGPULSE
          </span>
          <span className="font-display italic text-xl md:text-2xl font-bold tracking-wide text-[#EF1F1F] leading-none">
            PRO
          </span>
        </span>
      </button>

      {/* Desktop 5-Link Navigation */}
      <nav
        aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
        className="hidden lg:flex items-center gap-6"
      >
        {desktopNav.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              item.active ? 'text-white' : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            {lang === 'ar' ? item.labelAr : item.labelEn}
            {item.active && (
              <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#EF1F1F]" />
            )}
          </button>
        ))}
      </nav>

      {/* Right Contextual Training Controls — clean & uncluttered */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onSelectMe}
          title={lang === 'ar' ? 'نقاط الخبرة ومستوى الملاكم' : 'Experience Points & Fighter Rank'}
          className="min-h-[38px] inline-flex items-center gap-1 px-1.5 text-xs font-mono-tabular font-bold text-white/90 hover:text-white whitespace-nowrap cursor-pointer transition-colors"
        >
          <Zap className="w-3.5 h-3.5 shrink-0" style={{ color: tierColor }} />
          <span>{xp}</span>
          <span className="text-[10px] text-white/55">XP</span>
          {liveSessionXp > 0 && (
            <span className="text-[10px] font-bold text-[#10B981]">+{liveSessionXp}</span>
          )}
        </button>

        {isWorkoutRoom && (
          <>
            <button
              type="button"
              onClick={onToggleTvMode}
              title={lang === 'ar' ? 'وضع التلفاز (ملء الشاشة)' : 'TV Cast Fullscreen'}
              className={`hidden sm:inline-flex min-h-[36px] items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                tvMode
                  ? 'bg-[#38BDF8] text-[#090B0E]'
                  : 'text-white/75 hover:text-white hover:bg-white/10'
              }`}
            >
              <Tv className="w-4 h-4" />
              <span>TV</span>
            </button>

            <button
              type="button"
              onClick={onOpenGuide}
              title={lang === 'ar' ? 'دليل التدريب' : 'Training Guide'}
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white/75 hover:text-white hover:bg-white/10 whitespace-nowrap cursor-pointer transition-colors"
            >
              <BookOpen className="w-4 h-4 text-[#F59E0B]" />
              <span>{lang === 'ar' ? 'الدليل' : 'Guide'}</span>
            </button>

            <button
              type="button"
              onClick={onResetSession}
              title={lang === 'ar' ? 'إعادة الجولة' : 'Reset Round'}
              aria-label={lang === 'ar' ? 'إعادة الجولة' : 'Reset Round'}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleSession}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-all active:scale-[0.98] cursor-pointer ${
                sessionRunning
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-[#EF1F1F] text-white hover:bg-[#DC2626]'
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
          </>
        )}
      </div>
    </header>
  );
}
