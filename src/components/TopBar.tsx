import { Play, Square } from 'lucide-react';
import type { Lang, MainSection } from '../types/boxing';
import { BRAND_ASSETS } from '../data/boxingData';

interface TopBarProps {
  lang: Lang;
  section: MainSection;
  onSelectSection: (s: MainSection) => void;
  sessionRunning: boolean;
  onToggleSession: () => void;
}

export function TopBar({
  lang,
  section,
  onSelectSection,
  sessionRunning,
  onToggleSession,
}: TopBarProps) {
  const navItems: { id: MainSection; labelAr: string; labelEn: string }[] = [
    { id: 'arena', labelAr: 'الساحة', labelEn: 'Arena' },
    { id: 'reflex', labelAr: 'رد الفعل', labelEn: 'Reflex' },
    { id: 'lab', labelAr: 'المختبر', labelEn: 'Combo Lab' },
    { id: 'profile', labelAr: 'الإعدادات', labelEn: 'Setup' },
  ];

  return (
    <header className="h-16 w-full shrink-0 border-b border-white/[0.08] bg-[#0B0E13] px-4 md:px-8 flex items-center justify-between gap-4 md:gap-8 z-30">
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectSection('arena')}
        className="flex items-center gap-2.5 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] rounded-md"
      >
        <img
          src={BRAND_ASSETS.logo}
          alt="RingPulse"
          referrerPolicy="no-referrer"
          className="h-8 w-8 rounded-md object-cover border border-white/10"
        />
        <span className="font-display text-xl font-bold tracking-wide text-white">
          RINGPULSE
        </span>
      </button>

      {/* Zone 2: 4 Clean Single-Line Nav Links */}
      <nav
        aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
        className="flex items-center gap-4 md:gap-7 overflow-x-auto no-scrollbar"
      >
        {navItems.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {lang === 'ar' ? item.labelAr : item.labelEn}
              {active && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#DC2626]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 Primary Action CTA */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={onToggleSession}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
            sessionRunning
              ? 'bg-[#272B36] text-white hover:bg-[#323745] border border-white/15'
              : 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
          }`}
        >
          {sessionRunning ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          <span>
            {sessionRunning
              ? lang === 'ar'
                ? 'إيقاف'
                : 'Stop'
              : lang === 'ar'
              ? 'ابدأ الجولة'
              : 'Start Round'}
          </span>
        </button>
      </div>
    </header>
  );
}
