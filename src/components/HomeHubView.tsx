import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Play,
  Scissors,
  SlidersHorizontal,
  Star,
  Swords,
  Trophy,
  Video,
} from 'lucide-react';
import type {
  FightNightCareerRecord,
  FighterProfile,
  Lang,
  TrainingSettings,
} from '../types/boxing';
import heavyBagImg from '../assets/images/card_heavy_bag_1796104176004.jpg';
import sparringImg from '../assets/images/card_sparring_ring_1796104171868.jpg';
import handWrapsImg from '../assets/images/card_hand_wraps_1796104172593.jpg';
import learnBoxingImg from '../assets/images/card_learn_boxing_1796104175347.jpg';
import type {
  DailyRecommendedWorkout,
  FighterLevel,
  OnboardingPreferences,
  TrainingGoal,
} from '../utils/onboardingPlan';
import { DailyFocusCard } from './DailyFocusCard';

interface HomeHubViewProps {
  lang: Lang;
  settings: TrainingSettings;
  profile: FighterProfile;
  career: FightNightCareerRecord;
  completedWeekDaysCount: number;
  onboardingPrefs: OnboardingPreferences;
  onSaveOnboarding: (next: {
    stance: TrainingSettings['stance'];
    level: FighterLevel;
    goal: TrainingGoal;
  }) => void;
  onStartDailyWorkout: (workout: DailyRecommendedWorkout) => void;
  onStartHeavyBag: () => void;
  onStartSparring: () => void;
  onStartShadowboxing: () => void;
  onOpenAllWorkouts: () => void;
  onOpenCustomBuilder: () => void;
  onOpenCalendarPlan: () => void;
  onOpenLearnAcademy: () => void;
  onOpenFreestyleTimer: () => void;
  onOpenFightNight: () => void;
  onOpenFormCheck: () => void;
  onOpenVideoSplitter: () => void;
  onOpenVideoStudio: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HomeHubView({
  lang,
  settings,
  profile,
  career,
  completedWeekDaysCount,
  onboardingPrefs,
  onSaveOnboarding,
  onStartDailyWorkout,
  onStartHeavyBag,
  onStartSparring,
  onStartShadowboxing,
  onOpenAllWorkouts,
  onOpenCustomBuilder,
  onOpenCalendarPlan,
  onOpenLearnAcademy,
  onOpenFreestyleTimer,
  onOpenFightNight,
  onOpenFormCheck,
  onOpenVideoSplitter,
  onOpenVideoStudio,
}: HomeHubViewProps) {
  const isAr = lang === 'ar';
  const Chevron = isAr ? ChevronLeft : ChevronRight;

  const popularWorkouts = [
    {
      id: 'heavybag-pro',
      titleAr: 'قوة الكيس الثقيل',
      titleEn: 'Heavy Bag Power',
      durationAr: '18 دقيقة',
      durationEn: '18 MIN',
      rating: '4.9 / 5',
      metaAr: 'تبديل إيقاع تلقائي',
      metaEn: 'Auto-pace rounds',
      image: heavyBagImg,
      onClick: onStartHeavyBag,
    },
    {
      id: 'ai-sparring',
      titleAr: 'اسبارنج ذكي حي',
      titleEn: 'Live AI Sparring',
      durationAr: '15 دقيقة',
      durationEn: '15 MIN',
      rating: '4.9 / 5',
      metaAr: 'خصم بحركة قدمين وتفادٍ',
      metaEn: 'Footwork & evasion AI',
      image: sparringImg,
      onClick: onStartSparring,
    },
    {
      id: 'shadow-flow',
      titleAr: 'ملاكمة الظل والكومبو',
      titleEn: 'Shadow & Combos',
      durationAr: '12 دقيقة',
      durationEn: '12 MIN',
      rating: '4.8 / 5',
      metaAr: 'إيقاع وتكنيك متدرّج',
      metaEn: 'Tempo & rhythm flow',
      image: handWrapsImg,
      onClick: onStartShadowboxing,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-white text-[#0B0D11]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 md:px-8 pt-5 pb-10 space-y-7">
        {/* ============================================================ */}
        {/* 0. QUICK 3-STEP ONBOARDING OR TODAY'S RECOMMENDED WORKOUT    */}
        {/* ============================================================ */}
        <DailyFocusCard
          lang={lang}
          stance={settings.stance}
          prefs={onboardingPrefs}
          onSaveOnboarding={onSaveOnboarding}
          onStartDailyWorkout={onStartDailyWorkout}
        />

        {/* ============================================================ */}
        {/* 1. POPULAR WORKOUTS CAROUSEL                                 */}
        {/* ============================================================ */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B0D11]">
              {isAr ? 'تمارين شائعة' : 'Popular workouts'}
            </h2>
            <button
              type="button"
              onClick={onOpenAllWorkouts}
              className="min-h-[40px] inline-flex items-center gap-0.5 text-sm font-semibold text-[#111827] hover:text-[#DC2626] transition-colors cursor-pointer"
            >
              <span>{isAr ? 'المزيد' : 'More'}</span>
              <Chevron className="w-4 h-4" />
            </button>
          </div>

          <div className="flex md:grid md:grid-cols-4 gap-3 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-1 -mx-4 px-4 md:mx-0 md:px-0">
            {popularWorkouts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group relative snap-start shrink-0 w-[168px] sm:w-[196px] md:w-auto aspect-[3/4] rounded-2xl overflow-hidden bg-[#0A0C10] text-start shadow-sm active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
              >
                <img
                  src={item.image}
                  alt={isAr ? item.titleAr : item.titleEn}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/25" />

                {/* Top Duration Label */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                  <span className="bg-black/75 backdrop-blur-sm text-white text-[11px] font-bold font-mono-tabular px-2 py-0.5 rounded-md">
                    {isAr ? item.durationAr : item.durationEn}
                  </span>
                </div>

                {/* Bottom Content */}
                <div className="absolute bottom-3 inset-x-3 space-y-1">
                  <p className="text-sm sm:text-base font-bold text-white leading-snug">
                    {isAr ? item.titleAr : item.titleEn}
                  </p>
                  <p className="text-[11px] text-white/75 truncate">
                    {isAr ? item.metaAr : item.metaEn}
                  </p>
                  <div className="flex items-center gap-1 pt-0.5 text-xs font-mono-tabular font-semibold text-white">
                    <Star className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15]" />
                    <span>{item.rating}</span>
                  </div>
                </div>
              </button>
            ))}

            {/* Sleek Black "More >" Action Tile (matching reference layout) */}
            <button
              type="button"
              onClick={onOpenAllWorkouts}
              className="snap-start shrink-0 w-[168px] sm:w-[196px] md:w-auto aspect-[3/4] rounded-2xl bg-[#050608] hover:bg-[#12151C] text-white flex flex-col items-center justify-center gap-2 transition-colors active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <span className="inline-flex items-center gap-1 text-base font-bold">
                <span>{isAr ? 'المزيد' : 'More'}</span>
                <Chevron className="w-4 h-4" />
              </span>
              <span className="text-xs text-white/55 px-4 text-center">
                {isAr ? 'الكف · كرة السرعة · الكوبرا' : 'Mitts · Speed Bag · Cobra'}
              </span>
            </button>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 2. COMBINE YOUR TRAINING (2-COLUMN EDITORIAL CARDS)          */}
        {/* ============================================================ */}
        <section className="space-y-3">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B0D11]">
            {isAr ? 'اجمع تدريباتك' : 'Combine your training'}
          </h2>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {/* Train Now Card */}
            <button
              type="button"
              onClick={onOpenCustomBuilder}
              className="group relative aspect-[4/4.3] sm:aspect-[16/11] rounded-2xl overflow-hidden bg-[#181B22] text-start shadow-sm active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <img
                src={handWrapsImg}
                alt={isAr ? 'ابدأ التمرين الآن' : 'Train Now'}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/15" />

              {/* Center Circular Play Affordance */}
              <div className="absolute inset-0 flex items-center justify-center pb-8">
                <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white group-hover:bg-[#DC2626] group-hover:border-[#DC2626] transition-colors">
                  <Play className="w-4 h-4 fill-current" />
                </span>
              </div>

              <div className="absolute bottom-3.5 inset-x-3.5 space-y-0.5">
                <p className="text-base sm:text-lg font-bold text-white leading-tight">
                  {isAr ? 'تدرّب الآن!' : 'Train Now!'}
                </p>
                <p className="text-xs text-white/80 leading-snug">
                  {isAr ? 'صمّم جلستك أو ادخل الحلبة 3D' : 'Create your own session'}
                </p>
              </div>
            </button>

            {/* Calendar & Weekly Plan Card */}
            <button
              type="button"
              onClick={onOpenCalendarPlan}
              className="group relative aspect-[4/4.3] sm:aspect-[16/11] rounded-2xl overflow-hidden bg-gradient-to-b from-[#6B7280] via-[#2D333E] to-[#050608] text-start shadow-sm active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              {/* Clean Custom Calendar & Clock Graphic (faithful to reference) */}
              <div className="absolute inset-0 flex items-center justify-center pb-9 pointer-events-none">
                <svg
                  viewBox="0 0 140 120"
                  className="w-28 h-24 sm:w-36 sm:h-28 drop-shadow-md"
                  aria-hidden="true"
                >
                  <rect
                    x="18"
                    y="22"
                    width="92"
                    height="78"
                    rx="10"
                    fill="#E5E7EB"
                    fillOpacity="0.9"
                  />
                  <rect x="18" y="22" width="92" height="20" rx="8" fill="#F9FAFB" />
                  <rect x="34" y="12" width="8" height="18" rx="4" fill="#D1D5DB" />
                  <rect x="60" y="12" width="8" height="18" rx="4" fill="#D1D5DB" />
                  <rect x="86" y="12" width="8" height="18" rx="4" fill="#D1D5DB" />
                  {/* Grid squares */}
                  {[0, 1, 2, 3].map((col) =>
                    [0, 1, 2].map((row) => (
                      <rect
                        key={`${col}-${row}`}
                        x={30 + col * 18}
                        y={50 + row * 14}
                        width="11"
                        height="9"
                        rx="2"
                        fill="#4B5563"
                        fillOpacity="0.65"
                      />
                    ))
                  )}
                  {/* Crimson Clock Accent */}
                  <circle cx="104" cy="84" r="21" fill="#DC2626" fillOpacity="0.92" />
                  <circle cx="104" cy="84" r="16" fill="#0B0D11" fillOpacity="0.25" />
                  <path
                    d="M104 74 V84 L112 89"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </svg>
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />

              <div className="absolute bottom-3.5 inset-x-3.5 space-y-0.5">
                <p className="text-base sm:text-lg font-bold text-white leading-tight">
                  {isAr ? 'الجدول والخطة' : 'Calendar'}
                </p>
                <p className="text-xs text-white/80 leading-snug">
                  {isAr
                    ? `خطة الأسبوع (${completedWeekDaysCount}/7) والتحليلات`
                    : `Weekly plan (${completedWeekDaysCount}/7) & trends`}
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 3. LEARN  |  FREESTYLE (PAIRED HEADINGS + CARDS)             */}
        {/* ============================================================ */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4">
          {/* Column A: Learn */}
          <div className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B0D11]">
              {isAr ? 'تعلّم' : 'Learn'}
            </h2>
            <button
              type="button"
              onClick={onOpenLearnAcademy}
              className="group relative w-full aspect-[4/4.6] sm:aspect-[16/11] rounded-2xl overflow-hidden bg-[#111318] text-start shadow-sm active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <img
                src={learnBoxingImg}
                alt={isAr ? 'تعلّم أساسيات الملاكمة' : 'Learn Boxing Academy'}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />

              <div className="absolute bottom-3.5 inset-x-3.5 space-y-1">
                <p className="text-base sm:text-lg font-bold text-white leading-tight">
                  {isAr ? 'جديد في الملاكمة؟' : 'New to boxing?'}
                </p>
                <p className="text-xs text-white/80 leading-snug">
                  {isAr
                    ? 'أكاديمية التقنيات والشرح البطيء 0.5x'
                    : 'Start with the slow-mo technique academy'}
                </p>
              </div>
            </button>
          </div>

          {/* Column B: Freestyle Round Timer */}
          <div className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B0D11]">
              {isAr ? 'تدريب حر' : 'Freestyle'}
            </h2>
            <button
              type="button"
              onClick={onOpenFreestyleTimer}
              className="group relative w-full aspect-[4/4.6] sm:aspect-[16/11] rounded-2xl overflow-hidden bg-[#050608] text-start shadow-sm active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              {/* Circular Crimson Round Timer Graphic (faithful to reference) */}
              <div className="absolute inset-0 flex items-center justify-center pb-10">
                <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke="#262A34"
                      strokeWidth="5"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke="#EF1F1F"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray="314"
                      strokeDashoffset="145"
                      className="group-hover:stroke-[#FF3B3B] transition-colors"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                    <Play className="w-3.5 h-3.5 mb-1 text-white/85" />
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-bold tracking-tight leading-none">
                      {formatClock(settings.roundSeconds)}
                    </span>
                    <span className="w-7 h-[2px] bg-[#EF1F1F] my-1" />
                    <span className="font-mono-tabular text-[11px] text-white/60">
                      {settings.totalRounds} × {formatClock(settings.roundSeconds)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="absolute bottom-3.5 inset-x-3.5 space-y-0.5">
                <p className="text-base sm:text-lg font-bold text-white leading-tight">
                  {isAr ? 'مؤقّت الجولات' : 'Round timer'}
                </p>
                <p className="text-xs text-white/75 leading-snug">
                  {isAr ? 'جرس احترافي وتنفس للتدريب الحر' : 'For freestyle training'}
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 4. QUICK PRO TOOLS (CLEAN HAIRLINE LIST — ZERO PILL CLUTTER) */}
        {/* ============================================================ */}
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B0D11]">
              {isAr ? 'أدوات المحترفين' : 'Pro Tools'}
            </h2>
            <span className="text-xs font-mono-tabular text-[#6B7280]">
              {profile.xp} XP · {career.wins}-{career.losses}-{career.draws}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenFightNight}
              className="min-h-[60px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-start transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#0B0D11] text-white flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-[#EF4444]" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B0D11] truncate">
                    {isAr ? 'بطولة النزالات (Fight Night)' : 'Fight Night Career'}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {isAr ? '4 خصوم بأساليب حقيقية وبطاقات حكّام' : '4 pro styles with 10-point scorecards'}
                  </p>
                </div>
              </div>
              <Chevron className="w-4 h-4 text-[#94A3B8] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenFormCheck}
              className="min-h-[60px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-start transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#0B0D11] text-white flex items-center justify-center shrink-0">
                  <Camera className="w-4 h-4 text-[#EF4444]" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B0D11] truncate">
                    {isAr ? 'فحص الأداء والحراسة بالكاميرا' : 'Camera Form & Guard Check'}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {isAr ? 'رصد هبوط الحراسة وتكرار اللكمات تلقائياً' : 'Live guard-drop & head-movement audit'}
                  </p>
                </div>
              </div>
              <Chevron className="w-4 h-4 text-[#94A3B8] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenVideoSplitter}
              className="min-h-[60px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-start transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#0B0D11] text-white flex items-center justify-center shrink-0">
                  <Scissors className="w-4 h-4 text-[#EF4444]" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B0D11] truncate">
                    {isAr ? 'مقسّم الفيديو السريع للكمات' : 'Multi-Clip Video Splitter'}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {isAr ? 'استخرج كل اللكمات من فيديو واحد' : 'Slice multiple moves from one video'}
                  </p>
                </div>
              </div>
              <Chevron className="w-4 h-4 text-[#94A3B8] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenVideoStudio}
              className="min-h-[60px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-start transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#0B0D11] text-white flex items-center justify-center shrink-0">
                  <Video className="w-4 h-4 text-[#EF4444]" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B0D11] truncate">
                    {isAr ? 'استوديو الملاكم ومزامنة الصوت' : 'Fighter Studio & Sync'}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {isAr ? 'مقاطعك المخصصة وقص البداية والنهاية' : 'Custom fighter clips, trim & speech sync'}
                  </p>
                </div>
              </div>
              <Chevron className="w-4 h-4 text-[#94A3B8] shrink-0" />
            </button>
          </div>

          {/* Direct 3D Sparring & Interactive Modes Row */}
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
            <button
              type="button"
              onClick={onStartSparring}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0B0D11] hover:text-[#DC2626] cursor-pointer py-1.5"
            >
              <Swords className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>{isAr ? 'دخول الاسبارنج 3D' : 'Enter 3D Sparring'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAllWorkouts}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0B0D11] hover:text-[#DC2626] cursor-pointer py-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>{isAr ? 'كل أوضاع الحلبة التفاعلية' : 'All 3D Interactive Modes'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
