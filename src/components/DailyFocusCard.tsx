import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Play, SlidersHorizontal } from 'lucide-react';
import type { Lang, Stance } from '../types/boxing';
import {
  buildDailyRecommendedWorkout,
  getGoalLabel,
  getLevelDefaults,
  type DailyRecommendedWorkout,
  type FighterLevel,
  type OnboardingPreferences,
  type TrainingGoal,
} from '../utils/onboardingPlan';

interface DailyFocusCardProps {
  lang: Lang;
  stance: Stance;
  prefs: OnboardingPreferences;
  onSaveOnboarding: (next: {
    stance: Stance;
    level: FighterLevel;
    goal: TrainingGoal;
  }) => void;
  onStartDailyWorkout: (workout: DailyRecommendedWorkout) => void;
}

export function DailyFocusCard({
  lang,
  stance,
  prefs,
  onSaveOnboarding,
  onStartDailyWorkout,
}: DailyFocusCardProps) {
  const isAr = lang === 'ar';
  const [editing, setEditing] = useState(!prefs.completed);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draftStance, setDraftStance] = useState<Stance>(stance);
  const [draftLevel, setDraftLevel] = useState<FighterLevel>(prefs.level);
  const [draftGoal, setDraftGoal] = useState<TrainingGoal>(prefs.goal);

  useEffect(() => {
    if (prefs.completed) {
      setEditing(false);
    }
  }, [prefs.completed]);

  const daily = buildDailyRecommendedWorkout(prefs, stance);
  const levelInfo = getLevelDefaults(prefs.level);
  const goalInfo = getGoalLabel(prefs.goal);
  const stanceLabel =
    stance === 'orthodox'
      ? isAr
        ? 'أرثوذكس'
        : 'Orthodox'
      : isAr
      ? 'ساوثبو'
      : 'Southpaw';

  const openEditor = () => {
    setDraftStance(stance);
    setDraftLevel(prefs.level);
    setDraftGoal(prefs.goal);
    setStep(1);
    setEditing(true);
  };

  const handleFinish = () => {
    onSaveOnboarding({
      stance: draftStance,
      level: draftLevel,
      goal: draftGoal,
    });
    setEditing(false);
  };

  const handleSkip = () => {
    onSaveOnboarding({
      stance,
      level: prefs.level,
      goal: prefs.goal,
    });
    setEditing(false);
  };

  const NextArrow = isAr ? ChevronLeft : ChevronRight;
  const PrevArrow = isAr ? ChevronRight : ChevronLeft;

  if (editing) {
    return (
      <section
        aria-label={isAr ? 'إعداد خطتك السريعة' : 'Quick Training Setup'}
        className="rounded-2xl bg-[#0B0D11] text-white p-5 sm:p-6 space-y-5 shadow-sm"
      >
        {/* Top Row: Step Kicker + Skip */}
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-white/65 font-mono-tabular">
              {isAr
                ? `إعداد سريع · الخطوة ${step} من 3`
                : `Quick Setup · Step ${step} of 3`}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
              {step === 1
                ? isAr
                  ? 'اختر وقفتك القتالية'
                  : 'Choose Your Boxing Stance'
                : step === 2
                ? isAr
                  ? 'حدّد مستواك الحالي'
                  : 'Select Your Experience Level'
                : isAr
                ? 'ما هدفك الأساسي من التدريب؟'
                : 'What Is Your Primary Goal?'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[38px] px-2.5 text-xs font-semibold text-white/65 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            {prefs.completed
              ? isAr
                ? 'إلغاء'
                : 'Cancel'
              : isAr
              ? 'تخطي الآن'
              : 'Skip for now'}
          </button>
        </div>

        {/* Slim Crimson Progress Track */}
        <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#EF1F1F] transition-all duration-200"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {/* Step 1: Stance */}
        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                {
                  id: 'orthodox' as Stance,
                  titleAr: 'أرثوذكس (يميني)',
                  titleEn: 'Orthodox (Right-Handed)',
                  subAr: 'اليد اليسرى للأمام للجاب واليمنى للضربة القوية.',
                  subEn: 'Left hand leads with the jab, right hand delivers power.',
                },
                {
                  id: 'southpaw' as Stance,
                  titleAr: 'ساوثبو (أعسر)',
                  titleEn: 'Southpaw (Left-Handed)',
                  subAr: 'اليد اليمنى للأمام واليسرى للضربة القوية الخلفية.',
                  subEn: 'Right hand leads with the jab, left hand delivers power.',
                },
              ]
            ).map((opt) => {
              const active = draftStance === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraftStance(opt.id)}
                  className={`min-h-[68px] text-start rounded-xl p-4 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/10 border-[#EF1F1F] text-white'
                      : 'bg-white/[0.03] border-white/12 text-white/80 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">
                      {isAr ? opt.titleAr : opt.titleEn}
                    </span>
                    {active && <Check className="w-4 h-4 text-[#EF1F1F] shrink-0" />}
                  </div>
                  <p className="text-xs text-white/65 mt-1 leading-relaxed">
                    {isAr ? opt.subAr : opt.subEn}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* Step 2: Level */}
        {step === 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: 'beginner' as FighterLevel,
                  titleAr: 'مبتدئ',
                  titleEn: 'Beginner',
                  metaAr: '3 جولات · دقيقتان · إيقاع هادئ',
                  metaEn: '3 rounds · 2 min · 0.85x pace',
                },
                {
                  id: 'intermediate' as FighterLevel,
                  titleAr: 'متوسط',
                  titleEn: 'Intermediate',
                  metaAr: '4 جولات · دقيقتان ونصف · إيقاع متوازن',
                  metaEn: '4 rounds · 2.5 min · 1.0x pace',
                },
                {
                  id: 'pro' as FighterLevel,
                  titleAr: 'محترف',
                  titleEn: 'Pro',
                  metaAr: '5 جولات · 3 دقائق · إيقاع سريع',
                  metaEn: '5 rounds · 3 min · 1.2x pace',
                },
              ]
            ).map((opt) => {
              const active = draftLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraftLevel(opt.id)}
                  className={`min-h-[68px] text-start rounded-xl p-4 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/10 border-[#EF1F1F] text-white'
                      : 'bg-white/[0.03] border-white/12 text-white/80 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">
                      {isAr ? opt.titleAr : opt.titleEn}
                    </span>
                    {active && <Check className="w-4 h-4 text-[#EF1F1F] shrink-0" />}
                  </div>
                  <p className="text-xs text-white/65 mt-1 font-mono-tabular">
                    {isAr ? opt.metaAr : opt.metaEn}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* Step 3: Goal */}
        {step === 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                {
                  id: 'fitness' as TrainingGoal,
                  titleAr: 'لياقة وحرق دهون',
                  titleEn: 'Fitness & Fat Burn',
                  subAr: 'كيس ثقيل، نط حبل، وكرة سرعة بوتيرة حرق عالية.',
                  subEn: 'Heavy bag, jump rope, and speed bag conditioning.',
                },
                {
                  id: 'technique' as TrainingGoal,
                  titleAr: 'تقنية وكومبوهات',
                  titleEn: 'Technique & Combos',
                  subAr: 'ملاكمة ظل، كفوف المدرب، وحبل التوقيت لإتقان الأداء.',
                  subEn: 'Shadowboxing, focus mitts, and timing rope precision.',
                },
                {
                  id: 'defense' as TrainingGoal,
                  titleAr: 'دفاع ورد فعل',
                  titleEn: 'Defense & Reflexes',
                  subAr: 'عصي التفادي، الكيس البندولي، وقراءة الخدع والكاونتر.',
                  subEn: 'Sparring sticks, slip bag, feint reads, and counters.',
                },
                {
                  id: 'sparring' as TrainingGoal,
                  titleAr: 'إسبارنج وقتال',
                  titleEn: 'Sparring & Fight IQ',
                  subAr: 'تحضير تكتيكي وجولات إسبارنج واقعية ضد الخصم الذكي.',
                  subEn: 'Tactical prep and live adaptive AI sparring rounds.',
                },
              ]
            ).map((opt) => {
              const active = draftGoal === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraftGoal(opt.id)}
                  className={`min-h-[68px] text-start rounded-xl p-4 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/10 border-[#EF1F1F] text-white'
                      : 'bg-white/[0.03] border-white/12 text-white/80 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">
                      {isAr ? opt.titleAr : opt.titleEn}
                    </span>
                    {active && <Check className="w-4 h-4 text-[#EF1F1F] shrink-0" />}
                  </div>
                  <p className="text-xs text-white/65 mt-1 leading-relaxed">
                    {isAr ? opt.subAr : opt.subEn}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3 pt-1">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <PrevArrow className="w-4 h-4" />
              <span>{isAr ? 'السابق' : 'Back'}</span>
            </button>
          ) : (
            <span className="text-xs text-white/55">
              {isAr ? 'يمكنك تعديل اختياراتك لاحقاً في أي وقت' : 'You can adjust this anytime'}
            </span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-extrabold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isAr ? 'التالي' : 'Next'}</span>
              <NextArrow className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-extrabold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              <span>{isAr ? 'اعتماد خطتي' : 'Save My Plan'}</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  // Configured Mode: Today's Recommended Workout Editorial Hero Anchor
  return (
    <section
      aria-label={isAr ? 'تمرين اليوم المقترح' : "Today's Recommended Workout"}
      className="rounded-2xl bg-[#0B0D11] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5 shadow-sm"
    >
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-white/70">
          <span className="text-[#EF1F1F] font-bold">
            {isAr ? 'تمرين اليوم المقترح' : "Today's Recommended Workout"}
          </span>
          <span aria-hidden="true">·</span>
          <span>{isAr ? goalInfo.ar : goalInfo.en}</span>
          <span aria-hidden="true">·</span>
          <span>{isAr ? levelInfo.labelAr : levelInfo.labelEn}</span>
          <span aria-hidden="true">·</span>
          <span>{stanceLabel}</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white text-balance">
          {isAr ? daily.camp.nameAr : daily.camp.nameEn}
        </h2>

        <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-2xl">
          {isAr ? daily.camp.descAr : daily.camp.descEn}
        </p>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs font-mono-tabular text-white/60">
          <span>
            {isAr ? `${daily.totalMinutes} دقيقة` : `${daily.totalMinutes} MIN`}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {isAr ? `${daily.roundsCount} جولات` : `${daily.roundsCount} ROUNDS`}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-full">
            {(isAr ? daily.modeNamesAr : daily.modeNamesEn).join(' · ')}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap md:flex-col items-center md:items-stretch gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => onStartDailyWorkout(daily)}
          className="min-h-[46px] flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-sm font-extrabold text-white transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{isAr ? 'ابدأ تمرين اليوم' : "Start Today's Workout"}</span>
        </button>

        <button
          type="button"
          onClick={openEditor}
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{isAr ? 'تعديل خطتي' : 'Adjust Plan'}</span>
        </button>
      </div>
    </section>
  );
}
