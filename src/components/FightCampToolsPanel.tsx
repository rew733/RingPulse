import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  HeartPulse,
  Moon,
  Scale,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Lang } from '../types/boxing';
import {
  computeReadinessScore,
  getTodayDateKey,
  getWeightClassForKg,
  loadFightCampData,
  saveFightCampData,
  type FightCampData,
} from '../utils/fightCampStore';

interface FightCampToolsPanelProps {
  lang: Lang;
  currentWeightKg: number;
  onSyncWeightKg: (kg: number) => void;
  refreshNonce?: number;
}

type WrapZone = 'thumb_loop' | 'wrist' | 'knuckles' | 'fingers' | 'thumb_lock' | 'palm_x' | 'finish';

interface HandWrapStep {
  id: number;
  zone: WrapZone;
  titleAr: string;
  titleEn: string;
  loopsPro: string;
  loopsQuick: string;
  cueAr: string;
  cueEn: string;
  tipAr: string;
  tipEn: string;
}

const HAND_WRAP_STEPS: HandWrapStep[] = [
  {
    id: 1,
    zone: 'thumb_loop',
    titleAr: 'تثبيت حلقة الإبهام',
    titleEn: 'Anchor Thumb Loop',
    loopsPro: 'البداية',
    loopsQuick: 'البداية',
    cueAr: 'أدخل إبهامك في الحلقة مع إبقاء وجه الكتابة للأسفل نحو ظهر اليد، وافرد الأصابع قليلاً.',
    cueEn: 'Hook the loop around your thumb with the printed side facing down across the back of your hand.',
    tipAr: 'حافظ على شدّ متوازن — لا تشدّ بقوة تمنع تدفق الدم.',
    tipEn: 'Keep tension snug and flat — never tight enough to numb fingers.',
  },
  {
    id: 2,
    zone: 'wrist',
    titleAr: 'تثبيت مفصل الرسغ',
    titleEn: 'Lock the Wrist',
    loopsPro: '3 لفات',
    loopsQuick: '2 لفتان',
    cueAr: 'لف الرباط حول مفصل الرسغ بثبات لمنع التواء اليد عند تسديد الكروس أو الهوك القوي.',
    cueEn: 'Wrap straight around the wrist joint to build a rigid splint against impact bending.',
    tipAr: 'تأكد أن الرباط يغطي عظمة الرسغ بالكامل دون طيّات.',
    tipEn: 'Keep the fabric flat across the wrist bone with zero creases.',
  },
  {
    id: 3,
    zone: 'knuckles',
    titleAr: 'وسادة حماية المفاصل',
    titleEn: 'Pad the Knuckles',
    loopsPro: '4 لفات',
    loopsQuick: '3 لفات',
    cueAr: 'اصعد قطرياً عبر ظهر الكف ولفّ الرباط مباشرة فوق مفاصل الأصابع الأمامية لصنع وسادة واقية.',
    cueEn: 'Cross diagonally over the back of the hand and wrap directly across the main knuckles.',
    tipAr: 'أبقِ أصابعك متباعدة قليلاً أثناء اللف حتى لا ينضغط الكف عند إغلاق القبضة.',
    tipEn: 'Spread your fingers slightly while wrapping so your fist closes comfortably.',
  },
  {
    id: 4,
    zone: 'fingers',
    titleAr: 'التثبيت بين الأصابع (X)',
    titleEn: 'Between-Fingers X-Cross',
    loopsPro: '3 فراغات',
    loopsQuick: 'فراغين',
    cueAr: 'مرّر الرباط من الرسغ بين الخنصر والبنصر، ثم الوسطى، ثم السبابة مع العودة للرسغ بعد كل تمريرة.',
    cueEn: 'Feed the wrap from wrist through pinky/ring, middle, and index gaps, anchoring back to the wrist.',
    tipAr: 'هذه الخطوة تمنع انزلاق وسادة المفاصل أثناء اللكم السريع.',
    tipEn: 'Prevents the knuckle cushion from shifting mid-round.',
  },
  {
    id: 5,
    zone: 'thumb_lock',
    titleAr: 'حماية مفصل الإبهام',
    titleEn: 'Figure-8 Thumb Lock',
    loopsPro: 'لفتان',
    loopsQuick: 'لفة واحدة',
    cueAr: 'اصعد من الرسغ ولف حول قاعدة الإبهام مرة واحدة ثم اعبر راحة اليد عائداً للرسغ.',
    cueEn: 'Bring the wrap up from the wrist around the thumb base, then lock back across the palm.',
    tipAr: 'يحمي الإبهام من الالتواء في اللكمات الجانبية (Hooks).',
    tipEn: 'Shields the thumb joint during hooks and tight inside work.',
  },
  {
    id: 6,
    zone: 'palm_x',
    titleAr: 'تقاطع ظهر الكف والرسغ',
    titleEn: 'Back-of-Hand X Reinforcement',
    loopsPro: 'لفتان',
    loopsQuick: 'لفة واحدة',
    cueAr: 'اعمل شكل (X) مشدود فوق ظهر اليد لتثبيت عظام مشط اليد مع المفاصل ككتلة واحدة.',
    cueEn: 'Form a firm X across the back of the hand to lock the metacarpals and knuckles into one unit.',
    tipAr: 'افتح وأغلق قبضتك الآن لاختبار الراحة والثبات.',
    tipEn: 'Clench and open your fist to verify solid support.',
  },
  {
    id: 7,
    zone: 'finish',
    titleAr: 'الإغلاق النهائي (الفيلكرو)',
    titleEn: 'Velcro Wrist Finish',
    loopsPro: 'قفل نهائي',
    loopsQuick: 'قفل نهائي',
    cueAr: 'أنهِ ما تبقى من الرباط حول الرسغ وأغلق لاصق الفيلكرو بإحكام فوق ظهر الرسغ.',
    cueEn: 'Finish the remaining length cleanly around the wrist and seal the Velcro flat on top.',
    tipAr: 'اختبار الملاكم: يجب أن تغلق قبضتك بصلابة مع بقاء لون أطراف الأصابع طبيعياً.',
    tipEn: 'Boxer check: tight solid fist with normal fingertip circulation.',
  },
];

function HandWrapDiagram({ zone, lang }: { zone: WrapZone; lang: Lang }) {
  const isAr = lang === 'ar';
  const active = '#EF1F1F';
  const idle = '#CBD5E1';

  return (
    <div className="bg-[#0B0D11] rounded-2xl p-4 flex flex-col items-center justify-center border border-[#1E293B] relative overflow-hidden">
      <svg
        viewBox="0 0 220 230"
        className="w-44 h-48 sm:w-48 sm:h-52"
        role="img"
        aria-label={isAr ? 'مخطط لف أربطة الملاكمة' : 'Boxing hand-wrap anatomical diagram'}
      >
        {/* Forearm & Wrist Silhouette */}
        <path
          d="M78 218 L78 158 C78 148 70 140 62 128 L42 104 C37 98 40 88 47 86 C54 84 61 90 67 98 L77 110 L77 52 C77 44 88 44 88 52 L88 94 L92 94 L92 38 C92 30 104 30 104 38 L104 92 L108 92 L108 42 C108 34 120 34 120 42 L120 94 L124 94 L124 58 C124 50 135 50 135 58 L135 128 C135 144 130 154 130 164 L130 218 Z"
          fill="#181D27"
          stroke="#475569"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Wrist Zone */}
        <rect
          x="74"
          y="160"
          width="60"
          height="32"
          rx="6"
          fill={zone === 'wrist' || zone === 'finish' ? active : idle}
          fillOpacity={zone === 'wrist' || zone === 'finish' ? 0.38 : 0.12}
          stroke={zone === 'wrist' || zone === 'finish' ? active : '#475569'}
          strokeWidth={zone === 'wrist' || zone === 'finish' ? 2.5 : 1.2}
        />

        {/* Knuckle Pad Zone */}
        <rect
          x="73"
          y="86"
          width="66"
          height="22"
          rx="9"
          fill={zone === 'knuckles' ? active : idle}
          fillOpacity={zone === 'knuckles' ? 0.45 : 0.12}
          stroke={zone === 'knuckles' ? active : '#475569'}
          strokeWidth={zone === 'knuckles' ? 2.6 : 1.2}
        />

        {/* Between-Fingers X Straps */}
        <g
          stroke={zone === 'fingers' ? active : '#475569'}
          strokeWidth={zone === 'fingers' ? 3.2 : 1.4}
          strokeLinecap="round"
          opacity={zone === 'fingers' ? 1 : 0.35}
        >
          <line x1="90" y1="88" x2="104" y2="158" />
          <line x1="106" y1="88" x2="94" y2="158" />
          <line x1="122" y1="90" x2="112" y2="158" />
        </g>

        {/* Thumb Loop & Thumb Lock */}
        <ellipse
          cx="54"
          cy="104"
          rx="16"
          ry="10"
          transform="rotate(-38 54 104)"
          fill={zone === 'thumb_loop' || zone === 'thumb_lock' ? active : 'none'}
          fillOpacity={zone === 'thumb_loop' || zone === 'thumb_lock' ? 0.4 : 0}
          stroke={zone === 'thumb_loop' || zone === 'thumb_lock' ? active : '#475569'}
          strokeWidth={zone === 'thumb_loop' || zone === 'thumb_lock' ? 2.8 : 1.3}
        />

        {/* Back-of-Hand X Reinforcement */}
        <g
          stroke={zone === 'palm_x' ? active : '#64748B'}
          strokeWidth={zone === 'palm_x' ? 4 : 1.4}
          strokeLinecap="round"
          opacity={zone === 'palm_x' ? 1 : 0.25}
        >
          <line x1="78" y1="108" x2="129" y2="160" />
          <line x1="129" y1="108" x2="78" y2="160" />
        </g>

        {/* Finish Velcro Seal Bar */}
        {zone === 'finish' && (
          <g>
            <rect x="82" y="170" width="44" height="12" rx="4" fill="#10B981" />
            <circle cx="118" cy="176" r="3" fill="#FFFFFF" />
          </g>
        )}
      </svg>

      <div className="mt-1 text-[11px] font-bold text-white/80 text-center">
        {zone === 'thumb_loop' && (isAr ? 'نقطة التثبيت: حلقة الإبهام' : 'Anchor: Thumb Loop')}
        {zone === 'wrist' && (isAr ? 'التركيز: تثبيت مفصل الرسغ' : 'Focus: Wrist Stabilization')}
        {zone === 'knuckles' && (isAr ? 'التركيز: وسادة حماية المفاصل' : 'Focus: Knuckle Cushioning')}
        {zone === 'fingers' && (isAr ? 'التركيز: الربط المتقاطع بين الأصابع' : 'Focus: Between-Fingers X')}
        {zone === 'thumb_lock' && (isAr ? 'التركيز: قفل مفصل الإبهام' : 'Focus: Thumb Figure-8 Lock')}
        {zone === 'palm_x' && (isAr ? 'التركيز: تقاطع (X) على ظهر الكف' : 'Focus: Metacarpal X-Cross')}
        {zone === 'finish' && (isAr ? 'الإنهاء: إغلاق لاصق الرسغ بثبات' : 'Finish: Velcro Wrist Lock')}
      </div>
    </div>
  );
}

export function FightCampToolsPanel({
  lang,
  currentWeightKg,
  onSyncWeightKg,
  refreshNonce = 0,
}: FightCampToolsPanelProps) {
  const isAr = lang === 'ar';
  const [campData, setCampData] = useState<FightCampData>(() => loadFightCampData(currentWeightKg));
  const [wrapStepIdx, setWrapStepIdx] = useState(0);
  const [completedWrapSteps, setCompletedWrapSteps] = useState<number[]>([]);

  // Weigh-in form state
  const latestWeight =
    campData.weighIns.length > 0
      ? campData.weighIns[campData.weighIns.length - 1].weightKg
      : currentWeightKg;
  const [weightInput, setWeightInput] = useState<string>(String(latestWeight));
  const [targetInput, setTargetInput] = useState<string>(String(campData.targetWeightKg));
  const [campFeedback, setCampFeedback] = useState<string | null>(null);

  // Daily Recovery Check-in state
  const todayKey = getTodayDateKey();
  const existingTodayRecovery = campData.recoveryLogs.find((r) => r.dateKey === todayKey);
  const [sleepHours, setSleepHours] = useState<number>(existingTodayRecovery?.sleepHours ?? 7.5);
  const [soreness, setSoreness] = useState<1 | 2 | 3 | 4 | 5>(existingTodayRecovery?.soreness ?? 2);
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5>(existingTodayRecovery?.energy ?? 4);

  useEffect(() => {
    const reloaded = loadFightCampData(currentWeightKg);
    setCampData(reloaded);
    setTargetInput(String(reloaded.targetWeightKg));
    if (reloaded.weighIns.length > 0) {
      setWeightInput(String(reloaded.weighIns[reloaded.weighIns.length - 1].weightKg));
    }
  }, [refreshNonce, currentWeightKg]);

  const persistCamp = (next: FightCampData) => {
    setCampData(next);
    saveFightCampData(next);
  };

  const currentStep = HAND_WRAP_STEPS[wrapStepIdx] ?? HAND_WRAP_STEPS[0];
  const weightClass = useMemo(() => getWeightClassForKg(latestWeight), [latestWeight]);
  const targetClass = useMemo(
    () => getWeightClassForKg(campData.targetWeightKg),
    [campData.targetWeightKg]
  );
  const weightDelta = Math.round((latestWeight - campData.targetWeightKg) * 10) / 10;
  const dailyWaterLiters = Math.max(2.4, Math.min(6.0, Math.round(latestWeight * 0.044 * 10) / 10));

  const liveReadiness = useMemo(
    () => computeReadinessScore(sleepHours, soreness, energy),
    [sleepHours, soreness, energy]
  );

  const avgReadiness = useMemo(() => {
    if (campData.recoveryLogs.length === 0) return liveReadiness;
    const recent = campData.recoveryLogs.slice(-7);
    return Math.round(recent.reduce((acc, r) => acc + r.readinessScore, 0) / recent.length);
  }, [campData.recoveryLogs, liveReadiness]);

  const readinessAdvice =
    liveReadiness >= 80
      ? {
          tone: 'text-[#059669]',
          bg: 'bg-[#ECFDF5] border-[#A7F3D0]',
          ar: 'جاهزية قتالية عالية — مناسب للسبارنج الحي وجولات الشدة القصوى.',
          en: 'Peak fight readiness — green light for live sparring & high-intensity rounds.',
        }
      : liveReadiness >= 60
      ? {
          tone: 'text-[#D97706]',
          bg: 'bg-[#FFFBEB] border-[#FDE68A]',
          ar: 'جاهزية متوسطة — ركّز على ملاكمة الظل، الكف، والكرة المزدوجة بإيقاع تقني.',
          en: 'Moderate readiness — prioritize shadowboxing, focus mitts & technical double-end rhythm.',
        }
      : {
          tone: 'text-[#DC2626]',
          bg: 'bg-[#FEF2F2] border-[#FECACA]',
          ar: 'إجهاد مرتفع — خفّض الحمل اليوم واكتفِ بالإحماء وحركة الرأس والتنفس الاستشفائي.',
          en: 'High fatigue — dial back intensity to footwork, mobility & recovery breathing.',
        };

  const handleLogWeighIn = () => {
    const val = Math.round(Number(weightInput) * 10) / 10;
    if (!Number.isFinite(val) || val < 40 || val > 160) return;
    const targetVal = Math.round(Number(targetInput) * 10) / 10;
    const safeTarget =
      Number.isFinite(targetVal) && targetVal >= 40 && targetVal <= 160
        ? targetVal
        : campData.targetWeightKg;
    const next: FightCampData = {
      ...campData,
      targetWeightKg: safeTarget,
      weighIns: [
        ...campData.weighIns,
        {
          id: `w-${Date.now()}`,
          dateIso: new Date().toISOString(),
          weightKg: val,
        },
      ].slice(-30),
    };
    persistCamp(next);
    onSyncWeightKg(val);
    setCampFeedback(
      isAr ? `تم تسجيل وزن اليوم: ${val} كجم` : `Logged today's weigh-in: ${val} kg`
    );
    window.setTimeout(() => setCampFeedback(null), 2400);
  };

  const handleSaveRecovery = () => {
    const entry = {
      dateKey: todayKey,
      sleepHours,
      soreness,
      energy,
      readinessScore: liveReadiness,
    };
    const filtered = campData.recoveryLogs.filter((r) => r.dateKey !== todayKey);
    persistCamp({
      ...campData,
      recoveryLogs: [...filtered, entry].slice(-21),
    });
    setCampFeedback(
      isAr
        ? `تم حفظ استشفاء اليوم — الجاهزية ${liveReadiness}%`
        : `Saved recovery check-in — ${liveReadiness}% readiness`
    );
    window.setTimeout(() => setCampFeedback(null), 2400);
  };

  const handleDeleteLastWeighIn = () => {
    if (campData.weighIns.length === 0) return;
    persistCamp({
      ...campData,
      weighIns: campData.weighIns.slice(0, -1),
    });
  };

  // Weight trend SVG points
  const chartWeighIns = campData.weighIns.slice(-10);

  return (
    <div className="space-y-6">
      {campFeedback && (
        <div className="rounded-xl bg-[#0B0D11] text-white px-4 py-2.5 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{campFeedback}</span>
        </div>
      )}

      {/* ============================================================ */}
      {/* 1. INTERACTIVE HAND-WRAP GUIDE                               */}
      {/* ============================================================ */}
      <section className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#EF1F1F]" />
              <h2 className="text-base font-extrabold text-[#0B0D11]">
                {isAr ? 'دليل لف أربطة الملاكمة خطوة بخطوة' : 'Interactive Hand-Wrap Guide'}
              </h2>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              {isAr
                ? 'اتبع الخطوات السبع لحماية مفصل الرسغ وعظام اليد قبل ارتداء القفازات.'
                : 'Follow the 7 boxing steps to splint your wrist and cushion knuckles before gloving up.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-xl">
            {(
              [
                { id: 'pro180', ar: 'احترافي 180"', en: 'Pro 180"' },
                { id: 'quick120', ar: 'سريع 120"', en: 'Quick 120"' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => persistCamp({ ...campData, wrapStyle: st.id })}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  campData.wrapStyle === st.id
                    ? 'bg-[#0B0D11] text-white'
                    : 'text-[#475569] hover:text-[#0B0D11]'
                }`}
              >
                {isAr ? st.ar : st.en}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Diagram + Active Step Detail */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="md:col-span-2">
            <HandWrapDiagram zone={currentStep.zone} lang={lang} />
          </div>

          <div className="md:col-span-3 bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono-tabular font-extrabold text-[#EF1F1F]">
                  {isAr ? `الخطوة ${currentStep.id} من 7` : `Step ${currentStep.id} of 7`}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#F1F5F9] text-[11px] font-bold text-[#0B0D11]">
                  {campData.wrapStyle === 'pro180'
                    ? currentStep.loopsPro
                    : currentStep.loopsQuick}
                </span>
              </div>

              <h3 className="text-lg font-extrabold text-[#0B0D11]">
                {isAr ? currentStep.titleAr : currentStep.titleEn}
              </h3>

              <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                {isAr ? currentStep.cueAr : currentStep.cueEn}
              </p>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-xs text-[#475569]">
                <strong className="text-[#0B0D11]">{isAr ? 'ملاحظة المدرب: ' : 'Coach Tip: '}</strong>
                {isAr ? currentStep.tipAr : currentStep.tipEn}
              </div>
            </div>

            {/* Step Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                disabled={wrapStepIdx === 0}
                onClick={() => setWrapStepIdx((i) => Math.max(0, i - 1))}
                className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] disabled:opacity-40 cursor-pointer"
              >
                {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{isAr ? 'السابق' : 'Prev'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCompletedWrapSteps((prev) =>
                    prev.includes(currentStep.id) ? prev : [...prev, currentStep.id]
                  );
                  if (wrapStepIdx < HAND_WRAP_STEPS.length - 1) {
                    setWrapStepIdx((i) => i + 1);
                  }
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-extrabold text-white cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {wrapStepIdx < HAND_WRAP_STEPS.length - 1
                    ? isAr
                      ? 'تم · الخطوة التالية'
                      : 'Done · Next Step'
                    : isAr
                    ? 'اكتمل الربط!'
                    : 'Wrap Complete!'}
                </span>
                {wrapStepIdx < HAND_WRAP_STEPS.length - 1 &&
                  (isAr ? (
                    <ChevronLeft className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  ))}
              </button>
            </div>
          </div>
        </div>

        {/* 7-Step Quick Selector Bar */}
        <div className="grid grid-cols-7 gap-1.5">
          {HAND_WRAP_STEPS.map((step, idx) => {
            const isCurrent = idx === wrapStepIdx;
            const isDone = completedWrapSteps.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setWrapStepIdx(idx)}
                className={`min-h-[36px] rounded-xl text-xs font-mono-tabular font-bold border transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                    : isDone
                    ? 'bg-[#ECFDF5] border-[#10B981] text-[#059669]'
                    : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0B0D11]'
                }`}
              >
                {step.id}
              </button>
            );
          })}
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. WEIGHT CUT & RECOVERY READINESS TRACKER                   */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Weight Class & Daily Weigh-in Log */}
        <section className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#0284C7]" />
                <h2 className="text-base font-extrabold text-[#0B0D11]">
                  {isAr ? 'متابع الوزن وفئة القتال' : 'Fight Weight & Division Tracker'}
                </h2>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                {isAr
                  ? `فئتك الحالية: ${weightClass.nameAr} (${weightClass.limitLabel})`
                  : `Current Division: ${weightClass.nameEn} (${weightClass.limitLabel})`}
              </p>
            </div>
            <div className="text-end">
              <div className="text-xl font-extrabold font-mono-tabular text-[#0B0D11]">
                {latestWeight} <span className="text-xs font-semibold text-[#64748B]">kg</span>
              </div>
              <div
                className={`text-[11px] font-bold font-mono-tabular ${
                  Math.abs(weightDelta) <= 0.4
                    ? 'text-[#059669]'
                    : weightDelta > 0
                    ? 'text-[#D97706]'
                    : 'text-[#0284C7]'
                }`}
              >
                {Math.abs(weightDelta) <= 0.4
                  ? isAr
                    ? 'ضمن الوزن المستهدف'
                    : 'On Fight Weight'
                  : weightDelta > 0
                  ? isAr
                    ? `+${weightDelta} كجم فوق الهدف`
                    : `+${weightDelta} kg to cut`
                  : isAr
                  ? `${weightDelta} كجم تحت الهدف`
                  : `${weightDelta} kg under target`}
              </div>
            </div>
          </div>

          {/* Inputs for Today's Weigh-in & Target Weight */}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block bg-white border border-[#E2E8F0] rounded-xl p-2.5">
              <span className="text-[11px] font-bold text-[#64748B] block">
                {isAr ? 'وزن اليوم (كجم)' : "Today's Weight (kg)"}
              </span>
              <input
                type="number"
                step="0.1"
                min={40}
                max={160}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full mt-1 text-sm font-mono-tabular font-extrabold text-[#0B0D11] bg-transparent outline-none"
              />
            </label>
            <label className="block bg-white border border-[#E2E8F0] rounded-xl p-2.5">
              <span className="text-[11px] font-bold text-[#64748B] block">
                {isAr ? `الهدف (${targetClass.nameAr})` : `Target (${targetClass.nameEn})`}
              </span>
              <input
                type="number"
                step="0.1"
                min={40}
                max={160}
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="w-full mt-1 text-sm font-mono-tabular font-extrabold text-[#0B0D11] bg-transparent outline-none"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogWeighIn}
              className="flex-1 min-h-[42px] rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              {isAr ? 'تسجيل وزن اليوم وتحديث الهدف' : 'Log Weigh-In & Save Target'}
            </button>
            {campData.weighIns.length > 0 && (
              <button
                type="button"
                onClick={handleDeleteLastWeighIn}
                title={isAr ? 'حذف آخر قراءة' : 'Remove latest entry'}
                className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#E2E8F0] text-[#64748B] hover:text-[#DC2626] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Hydration Target & Weight Trend Sparkline */}
          <div className="flex items-center justify-between bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#475569]">
              <Droplets className="w-4 h-4 text-[#0284C7]" />
              {isAr ? 'هدف الترطيب اليومي للتدريب' : 'Daily Training Hydration'}
            </span>
            <span className="font-mono-tabular font-extrabold text-[#0284C7]">
              {dailyWaterLiters} {isAr ? 'لتر / يوم' : 'L / day'}
            </span>
          </div>

          {chartWeighIns.length >= 2 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#64748B]">
                <span>{isAr ? 'مسار الوزن (آخر القياسات)' : 'Weight Trend (Recent)'}</span>
                <span className="font-mono-tabular">
                  {chartWeighIns.length} {isAr ? 'قراءات' : 'entries'}
                </span>
              </div>
              {(() => {
                const w = 300;
                const h = 76;
                const pad = 12;
                const vals = chartWeighIns.map((e) => e.weightKg);
                const minV = Math.min(...vals, campData.targetWeightKg) - 0.5;
                const maxV = Math.max(...vals, campData.targetWeightKg) + 0.5;
                const span = Math.max(1, maxV - minV);
                const pts = chartWeighIns.map((e, i) => {
                  const x = pad + (i / (chartWeighIns.length - 1)) * (w - pad * 2);
                  const y = pad + (1 - (e.weightKg - minV) / span) * (h - pad * 2);
                  return { x, y };
                });
                const targetY =
                  pad + (1 - (campData.targetWeightKg - minV) / span) * (h - pad * 2);
                return (
                  <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-20">
                    <line
                      x1={pad}
                      y1={targetY}
                      x2={w - pad}
                      y2={targetY}
                      stroke="#10B981"
                      strokeDasharray="4 4"
                      strokeWidth="1.5"
                    />
                    <polyline
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                    />
                    {pts.map((p, idx) => (
                      <circle
                        key={idx}
                        cx={p.x}
                        cy={p.y}
                        r="3.2"
                        fill="#FFFFFF"
                        stroke="#0284C7"
                        strokeWidth="2"
                      />
                    ))}
                  </svg>
                );
              })()}
            </div>
          ) : (
            <div className="bg-white border border-dashed border-[#CBD5E1] rounded-xl px-3 py-3 text-center text-xs text-[#64748B]">
              {isAr
                ? 'سجّل قراءتين للوزن على الأقل لإظهار المنحنى البياني ومقارنته بالوزن المستهدف.'
                : 'Log at least 2 weigh-ins to plot your fight-camp weight trend against target.'}
            </div>
          )}
        </section>

        {/* Daily Recovery & Readiness Tracker */}
        <section className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-[#EF1F1F]" />
                <h2 className="text-base font-extrabold text-[#0B0D11]">
                  {isAr ? 'مؤشر الاستشفاء والجاهزية' : 'Daily Recovery Readiness'}
                </h2>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                {isAr
                  ? `متوسط آخر 7 أيام: ${avgReadiness}%`
                  : `7-Day Average Readiness: ${avgReadiness}%`}
              </p>
            </div>
            <div className="bg-[#0B0D11] text-white rounded-xl px-3 py-1.5 text-center">
              <div className="text-lg font-extrabold font-mono-tabular leading-tight">
                {liveReadiness}%
              </div>
              <div className="text-[10px] text-white/60">{isAr ? 'اليوم' : 'Today'}</div>
            </div>
          </div>

          {/* Sleep Slider */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-[#475569]">
                <Moon className="w-3.5 h-3.5 text-[#6366F1]" />
                {isAr ? 'ساعات النوم الليلة الماضية' : 'Sleep Hours Last Night'}
              </span>
              <span className="font-mono-tabular text-[#0B0D11]">
                {sleepHours} {isAr ? 'ساعة' : 'hrs'}
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={10}
              step={0.5}
              value={sleepHours}
              onChange={(e) => setSleepHours(Number(e.target.value))}
              className="w-full accent-[#0B0D11] cursor-pointer"
            />
          </div>

          {/* Muscle Soreness & Energy Rating Chips */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-2">
              <span className="text-[11px] font-bold text-[#475569] block">
                {isAr ? 'شدّ وإجهاد العضلات (1 خفيف - 5 عالٍ)' : 'Muscle Soreness (1–5)'}
              </span>
              <div className="grid grid-cols-5 gap-1">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSoreness(lvl)}
                    className={`min-h-[34px] rounded-lg text-xs font-mono-tabular font-bold border cursor-pointer ${
                      soreness === lvl
                        ? 'bg-[#EF1F1F] border-[#EF1F1F] text-white'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-2">
              <span className="text-[11px] font-bold text-[#475569] block">
                {isAr ? 'مستوى الطاقة والتركيز (1 - 5)' : 'Energy & Focus (1–5)'}
              </span>
              <div className="grid grid-cols-5 gap-1">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setEnergy(lvl)}
                    className={`min-h-[34px] rounded-lg text-xs font-mono-tabular font-bold border cursor-pointer ${
                      energy === lvl
                        ? 'bg-[#059669] border-[#059669] text-white'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Coaching Prescription */}
          <div className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${readinessAdvice.bg}`}>
            <div className={`flex items-center gap-1.5 ${readinessAdvice.tone}`}>
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{isAr ? readinessAdvice.ar : readinessAdvice.en}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveRecovery}
            className="w-full min-h-[42px] rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-white text-xs font-extrabold cursor-pointer transition-colors"
          >
            {isAr ? 'حفظ تقييم الاستشفاء لليوم' : "Save Today's Recovery Check-In"}
          </button>
        </section>
      </div>
    </div>
  );
}
