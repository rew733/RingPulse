import { useState } from 'react';
import { Flame, Loader2, Play, Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import type { CampRoundSpec, Lang, Stance, StructuredCamp, TrainingMode } from '../types/boxing';
import { requestAiGeneratedWorkout } from '../services/aiCoachClient';

interface WorkoutBuilderModalProps {
  open: boolean;
  lang: Lang;
  stance?: Stance;
  onLaunchCamp: (camp: StructuredCamp) => void;
  onClose: () => void;
}

type GoalId = 'fatburn' | 'speed' | 'defense' | 'power';
type EquipmentId = 'none' | 'heavybag' | 'camera';

const CUSTOM_CIRCUITS_KEY = 'ringpulse_custom_circuits_v1';

function loadSavedCircuits(): StructuredCamp[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CIRCUITS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const MODE_LABELS: Record<TrainingMode, { ar: string; en: string }> = {
  conditioning: { ar: 'نط الحبل / لياقة HIIT', en: 'Jump Rope / HIIT' },
  shadow: { ar: 'ملاكمة الظل (الحلبة)', en: 'Shadowboxing' },
  mitts: { ar: 'الكف (Mitts)', en: 'Focus Mitts' },
  heavybag: { ar: 'الكيس الثقيل', en: 'Heavy Bag' },
  cobra: { ar: 'كيس الكوبرا المرتد', en: 'Cobra Reflex Bag' },
  doubleend: { ar: 'الكرة المزدوجة 3D', en: 'Double-End Bag 3D' },
  sticks: { ar: 'العصي التفاعلية', en: 'Sparring Sticks' },
  timingrope: { ar: 'حبل التوقيت (كيس + حبل + عصا)', en: 'Timing Rope Drill' },
  counter: { ar: 'كاونتر (عصا + كف)', en: 'Counter Drill' },
  tactics: { ar: 'تكتيك وخداع بصري', en: 'Tactics Feint' },
  reaction: { ar: 'انفجار رد الفعل العشوائي', en: 'Reaction Burst' },
  sparring: { ar: 'اسبارنج حي AI', en: 'Live AI Sparring' },
  headfoot: { ar: 'حركة الرأس والقدمين', en: 'Head & Footwork' },
  combos: { ar: 'كومبوهات وإتقان', en: 'Combo Mastery' },
  speedbag: { ar: 'كرة السرعة الإيقاعية', en: 'Speed Bag Rhythm' },
  slipbag: { ar: 'كيس التفادي البندولي', en: 'Maize Slip Bag' },
  warmup: { ar: 'إحماء ونط حبل وتهدئة', en: 'Warmup & Cool-Down' },
  fightiq: { ar: 'ذكاء القتال وسيناريوهات الحلبة', en: 'Fight IQ Scenarios' },
};

function generateQuickWorkout(
  minutes: number,
  goal: GoalId,
  equipment: EquipmentId
): StructuredCamp {
  const roundCount = minutes <= 10 ? 3 : minutes <= 15 ? 4 : minutes <= 20 ? 5 : 6;
  const roundSec = minutes <= 10 ? 120 : 180;

  const rounds: CampRoundSpec[] = [
    {
      mode: 'conditioning',
      titleAr: 'إحماء نط الحبل وحركة القدمين',
      titleEn: 'Jump Rope & Footwork Warm-up',
      durationSec: Math.min(120, roundSec),
      restDrillAr: 'تمدد الأكتاف + 15 ثانية قفز خفيف',
      restDrillEn: 'Shoulder rolls + 15s light bounce',
    },
  ];

  const poolByGoal: Record<GoalId, TrainingMode[]> = {
    fatburn:
      equipment === 'heavybag'
        ? ['heavybag', 'conditioning', 'mitts', 'reaction', 'heavybag']
        : ['shadow', 'conditioning', 'reaction', 'mitts', 'conditioning'],
    speed:
      equipment === 'heavybag'
        ? ['cobra', 'reaction', 'mitts', 'heavybag', 'cobra']
        : ['cobra', 'reaction', 'mitts', 'shadow', 'cobra'],
    defense: ['headfoot', 'sticks', 'counter', 'tactics', 'sparring'],
    power:
      equipment === 'heavybag'
        ? ['heavybag', 'mitts', 'heavybag', 'counter', 'heavybag']
        : ['mitts', 'shadow', 'counter', 'sparring', 'conditioning'],
  };

  const pool = poolByGoal[goal];
  for (let i = 1; i < roundCount; i++) {
    const mode = pool[(i - 1) % pool.length];
    rounds.push({
      mode,
      titleAr: `جولة ${i + 1}: ${MODE_LABELS[mode].ar}`,
      titleEn: `Round ${i + 1}: ${MODE_LABELS[mode].en}`,
      durationSec: roundSec,
      restDrillAr: i % 2 === 0 ? 'تنفس عميق + 15 ثانية بلانك' : '10 ضغط سريع + حافظ على نفسك',
      restDrillEn: i % 2 === 0 ? 'Deep breath + 15s plank hold' : '10 fast push-ups + shake arms',
      heavyBagPhase: mode === 'heavybag' ? (i >= roundCount - 1 ? 'burnout' : 'power') : undefined,
    });
  }

  const goalNames: Record<GoalId, { ar: string; en: string }> = {
    fatburn: { ar: 'حرق الدهون واللياقة', en: 'Fat Burn & Conditioning' },
    speed: { ar: 'السرعة وردة الفعل', en: 'Speed & Reflex' },
    defense: { ar: 'الدفاع والزوايا', en: 'Defense & Angles' },
    power: { ar: 'القوة والضربات الحاسمة', en: 'Power & Heavy Impact' },
  };

  return {
    id: `quick-${Date.now()}`,
    nameAr: `حصة ${minutes} دقيقة — ${goalNames[goal].ar}`,
    nameEn: `${minutes}-Min ${goalNames[goal].en}`,
    descAr: `${rounds.length} جولات متكاملة مولّدة خصيصاً لهدفك ومعداتك.`,
    descEn: `${rounds.length} custom-tailored rounds generated for your goal and gear.`,
    level: 'intermediate',
    rounds,
  };
}

export function WorkoutBuilderModal({
  open,
  lang,
  stance = 'orthodox',
  onLaunchCamp,
  onClose,
}: WorkoutBuilderModalProps) {
  const [tab, setTab] = useState<'ai' | 'quick' | 'circuit'>('ai');
  const [minutes, setMinutes] = useState<number>(15);
  const [goal, setGoal] = useState<GoalId>('speed');
  const [equipment, setEquipment] = useState<EquipmentId>('none');

  // AI Custom Workout Generator state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLevel, setAiLevel] = useState<'beginner' | 'intermediate' | 'pro'>('intermediate');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiGeneratedCamp, setAiGeneratedCamp] = useState<StructuredCamp | null>(null);
  const [aiSource, setAiSource] = useState<'gemini' | 'offline_local' | null>(null);

  // Custom circuit state
  const [circuitName, setCircuitName] = useState('');
  const [draftRounds, setDraftRounds] = useState<CampRoundSpec[]>([
    {
      mode: 'conditioning',
      titleAr: 'إحماء نط الحبل',
      titleEn: 'Jump Rope Warm-up',
      durationSec: 120,
      restDrillAr: 'تمدد خفيف وتنفس',
      restDrillEn: 'Light stretch & breathe',
    },
    {
      mode: 'mitts',
      titleAr: 'كومبوهات الكف',
      titleEn: 'Focus Mitts Flow',
      durationSec: 180,
      restDrillAr: '10 ضغط سريع',
      restDrillEn: '10 fast push-ups',
    },
    {
      mode: 'cobra',
      titleAr: 'إيقاع وتفادي الكوبرا',
      titleEn: 'Cobra Bag Rhythm',
      durationSec: 180,
      restDrillAr: 'تهدئة وتنفس عميق',
      restDrillEn: 'Cooldown & deep breath',
    },
  ]);
  const [savedCircuits, setSavedCircuits] = useState<StructuredCamp[]>(() => loadSavedCircuits());

  if (!open) return null;

  const previewQuick = generateQuickWorkout(minutes, goal, equipment);

  const handleAddDraftRound = (mode: TrainingMode) => {
    setDraftRounds((prev) => [
      ...prev,
      {
        mode,
        titleAr: MODE_LABELS[mode].ar,
        titleEn: MODE_LABELS[mode].en,
        durationSec: 180,
        restDrillAr: 'تنفس عميق + فك العضلات',
        restDrillEn: 'Deep breath & shake out arms',
      },
    ]);
  };

  const handleSaveCircuit = () => {
    if (draftRounds.length === 0) return;
    const label = circuitName.trim() || (lang === 'ar' ? 'دائرتي القتالية' : 'My Custom Circuit');
    const created: StructuredCamp = {
      id: `circuit-${Date.now()}`,
      nameAr: label,
      nameEn: label,
      descAr: `${draftRounds.length} جولات مخصصة`,
      descEn: `${draftRounds.length} custom rounds`,
      level: 'pro',
      rounds: draftRounds,
    };
    const next = [created, ...savedCircuits].slice(0, 10);
    setSavedCircuits(next);
    try {
      localStorage.setItem(CUSTOM_CIRCUITS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setCircuitName('');
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedCircuits.filter((c) => c.id !== id);
    setSavedCircuits(next);
    try {
      localStorage.setItem(CUSTOM_CIRCUITS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleGenerateAiPlan = async () => {
    const cleaned = aiPrompt.trim();
    if (!cleaned) return;
    setAiLoading(true);
    setAiError(null);
    const res = await requestAiGeneratedWorkout({
      goalPrompt: cleaned,
      minutes,
      level: aiLevel,
      stance,
    });
    setAiLoading(false);
    if (res.camp) {
      setAiGeneratedCamp(res.camp);
      setAiSource(res.source ?? 'gemini');
    } else if (res.error) {
      setAiError(res.error);
    }
  };

  const quickAiPresets =
    lang === 'ar'
      ? [
          'أريد تحسين دفاعي ضد الهوك ورد الكاونتر في 15 دقيقة',
          'استعداد لخصم ضاغط وسريع في الاسبارنج',
          'حرق دهون مكثف بدون معدات ورفع التحمل',
        ]
      : [
          'Sharpen my hook defense & counter-punching in 15 min',
          'Prepare for a fast pressure fighter in sparring',
          'High-intensity zero-equipment fat burn & stamina',
        ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[88dvh] bg-[#0F131C] border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F59E0B]" />
            <h2 className="text-base font-bold text-white">
              {lang === 'ar' ? 'مصمم التمارين الذكي AI والدوائر' : 'AI Coach & Custom Workout Builder'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('ai')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'ai' ? 'bg-[#0284C7] text-white' : 'bg-[#161B26] text-[#94A3B8]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'مصمم AI بالطلب' : 'AI Coach Generator'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('quick')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'quick' ? 'bg-[#DC2626] text-white' : 'bg-[#161B26] text-[#94A3B8]'
            }`}
          >
            {lang === 'ar' ? 'مولّد سريع' : 'Quick Generator'}
          </button>
          <button
            type="button"
            onClick={() => setTab('circuit')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'circuit' ? 'bg-[#DC2626] text-white' : 'bg-[#161B26] text-[#94A3B8]'
            }`}
          >
            {lang === 'ar' ? 'باني الدوائر' : 'Custom Circuit'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'ai' ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#E2E8F0] block">
                  {lang === 'ar'
                    ? 'اكتب هدفك التدريبي بحرية وسيصمم لك المدرب الذكي حصة كاملة:'
                    : 'Describe your boxing goal and the AI Coach will design a tailored session:'}
                </label>
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'مثال: أتعب بعد الجولة الثانية وأريد تحسين تفادي الهوك والرد بكومبو سريع...'
                      : 'Example: I gas out in round 2 and want sharper hook defense + counter combos...'
                  }
                  className="w-full rounded-xl bg-[#151B27] border border-white/12 px-3.5 py-2.5 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {quickAiPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAiPrompt(preset)}
                      className="px-2.5 py-1 rounded-lg bg-[#151B27] hover:bg-[#1E273A] border border-white/10 text-[11px] text-[#CBD5E1] cursor-pointer text-start"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-semibold text-[#94A3B8] mb-1.5">
                    {lang === 'ar' ? 'المدة' : 'Duration'}
                  </div>
                  <div className="flex gap-1.5">
                    {[10, 15, 20, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMinutes(m)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          minutes === m
                            ? 'bg-[#0284C7] border-[#38BDF8] text-white'
                            : 'bg-[#151B27] border-white/10 text-[#94A3B8]'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-[#94A3B8] mb-1.5">
                    {lang === 'ar' ? 'المستوى' : 'Level'}
                  </div>
                  <div className="flex gap-1.5">
                    {(['beginner', 'intermediate', 'pro'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setAiLevel(lvl)}
                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          aiLevel === lvl
                            ? 'bg-[#DC2626] border-[#EF4444] text-white'
                            : 'bg-[#151B27] border-white/10 text-[#94A3B8]'
                        }`}
                      >
                        {lvl === 'beginner'
                          ? lang === 'ar'
                            ? 'مبتدئ'
                            : 'Beg'
                          : lvl === 'pro'
                          ? lang === 'ar'
                            ? 'محترف'
                            : 'Pro'
                          : lang === 'ar'
                          ? 'متوسط'
                          : 'Mid'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={aiLoading || !aiPrompt.trim()}
                onClick={handleGenerateAiPlan}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#DC2626] hover:opacity-95 text-xs font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {aiLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {aiLoading
                    ? lang === 'ar'
                      ? 'المدرب الذكي يصمم حصتك...'
                      : 'AI Coach designing your workout...'
                    : lang === 'ar'
                    ? 'ولّد خطة تدريب بالذكاء الاصطناعي'
                    : 'Generate AI Boxing Plan'}
                </span>
              </button>

              {aiError && (
                <div className="text-xs text-[#FCA5A5] bg-[#450A0A]/50 border border-[#EF4444]/40 rounded-xl px-3.5 py-2.5">
                  {aiError}
                </div>
              )}

              {aiGeneratedCamp && (
                <div className="bg-[#121826] border border-[#38BDF8]/35 rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">
                        {lang === 'ar' ? aiGeneratedCamp.nameAr : aiGeneratedCamp.nameEn}
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        {lang === 'ar' ? aiGeneratedCamp.descAr : aiGeneratedCamp.descEn}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/10 text-[#38BDF8] shrink-0">
                      {aiSource === 'gemini'
                        ? lang === 'ar'
                          ? 'ذكاء سحابي AI'
                          : 'Cloud AI'
                        : lang === 'ar'
                        ? 'محرك محلي'
                        : 'Offline Engine'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {aiGeneratedCamp.rounds.map((r, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 text-xs bg-white/[0.04] border border-white/[0.06] rounded-xl px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">
                            {lang === 'ar' ? r.titleAr : r.titleEn}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] truncate">
                            {lang === 'ar' ? r.restDrillAr : r.restDrillEn}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] font-bold text-[#F59E0B] shrink-0">
                          {Math.floor(r.durationSec / 60)}:{String(r.durationSec % 60).padStart(2, '0')}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onLaunchCamp(aiGeneratedCamp);
                      onClose();
                    }}
                    className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{lang === 'ar' ? 'ابدأ هذه الحصة الآن!' : 'Start AI Workout Now!'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : tab === 'quick' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Duration */}
                <div className="bg-[#151A26] border border-white/[0.08] rounded-xl p-3 space-y-2">
                  <div className="text-xs font-bold text-[#94A3B8]">
                    {lang === 'ar' ? '1. الوقت المتاح' : '1. Duration'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[10, 15, 20, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMinutes(m)}
                        className={`py-1.5 rounded-lg text-xs font-mono-tabular font-bold border cursor-pointer ${
                          minutes === m
                            ? 'bg-[#DC2626]/25 border-[#DC2626] text-white'
                            : 'bg-[#0E121B] border-white/10 text-[#94A3B8]'
                        }`}
                      >
                        {m} {lang === 'ar' ? 'د' : 'min'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Goal */}
                <div className="bg-[#151A26] border border-white/[0.08] rounded-xl p-3 space-y-2">
                  <div className="text-xs font-bold text-[#94A3B8]">
                    {lang === 'ar' ? '2. هدف الجلسة' : '2. Goal'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'fatburn', ar: 'حرق دهون', en: 'Fat Burn' },
                        { id: 'speed', ar: 'سرعة ورد فعل', en: 'Speed' },
                        { id: 'defense', ar: 'دفاع وزوايا', en: 'Defense' },
                        { id: 'power', ar: 'قوة', en: 'Power' },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGoal(g.id)}
                        className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          goal === g.id
                            ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FEF3C7]'
                            : 'bg-[#0E121B] border-white/10 text-[#94A3B8]'
                        }`}
                      >
                        {lang === 'ar' ? g.ar : g.en}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Equipment */}
                <div className="bg-[#151A26] border border-white/[0.08] rounded-xl p-3 space-y-2">
                  <div className="text-xs font-bold text-[#94A3B8]">
                    {lang === 'ar' ? '3. المعدات' : '3. Gear'}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {(
                      [
                        { id: 'none', ar: 'بدون معدات (منزلي)', en: 'No Equipment' },
                        { id: 'heavybag', ar: 'مع كيس ثقيل', en: 'Heavy Bag' },
                        { id: 'camera', ar: 'كاميرا تفاعلية', en: 'Camera Tracked' },
                      ] as const
                    ).map((eq) => (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => setEquipment(eq.id)}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border cursor-pointer text-start ${
                          equipment === eq.id
                            ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#E0F2FE]'
                            : 'bg-[#0E121B] border-white/10 text-[#94A3B8]'
                        }`}
                      >
                        {lang === 'ar' ? eq.ar : eq.en}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Generated Preview */}
              <div className="bg-[#131824] border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-[#F59E0B]" />
                    <span className="text-sm font-bold text-white">
                      {lang === 'ar' ? previewQuick.nameAr : previewQuick.nameEn}
                    </span>
                  </div>
                  <span className="text-xs font-mono-tabular text-[#10B981]">
                    {previewQuick.rounds.length} {lang === 'ar' ? 'جولات' : 'Rounds'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {previewQuick.rounds.map((r, i) => (
                    <div
                      key={`${r.mode}-${i}`}
                      className="flex items-center justify-between bg-[#0B0F17] border border-white/[0.06] rounded-lg px-3 py-2 text-xs"
                    >
                      <span className="text-white font-semibold">
                        {lang === 'ar' ? r.titleAr : r.titleEn}
                      </span>
                      <span className="font-mono-tabular text-[#94A3B8]">
                        {Math.round(r.durationSec / 60)}m
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLaunchCamp(previewQuick);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{lang === 'ar' ? 'ابدأ هذه الحصة فوراً' : 'Start Generated Session Now'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Add Round Chips */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#94A3B8]">
                  {lang === 'ar' ? 'أضف جولة إلى دائرتك:' : 'Add a round to your circuit:'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      'conditioning',
                      'shadow',
                      'mitts',
                      'heavybag',
                      'cobra',
                      'sticks',
                      'counter',
                      'reaction',
                      'headfoot',
                      'sparring',
                    ] as TrainingMode[]
                  ).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleAddDraftRound(m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#222939] border border-white/10 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-[#F59E0B]" />
                      <span>{lang === 'ar' ? MODE_LABELS[m].ar : MODE_LABELS[m].en}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Draft Rounds List */}
              <div className="space-y-1.5">
                {draftRounds.map((r, idx) => (
                  <div
                    key={`${r.mode}-${idx}`}
                    className="flex items-center justify-between gap-2 bg-[#141925] border border-white/[0.08] rounded-lg px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-white">
                      {idx + 1}. {lang === 'ar' ? r.titleAr : r.titleEn}
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={r.durationSec}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setDraftRounds((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, durationSec: val } : item))
                          );
                        }}
                        className="bg-[#0B0F17] border border-white/10 rounded px-2 py-1 text-[11px] font-mono-tabular text-white"
                      >
                        <option value={60}>1m</option>
                        <option value={120}>2m</option>
                        <option value={180}>3m</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftRounds((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 rounded bg-[#7F1D1D]/50 text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Save / Launch Row */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={circuitName}
                  onChange={(e) => setCircuitName(e.target.value)}
                  placeholder={lang === 'ar' ? 'اسم الدائرة التدريبية...' : 'Circuit name...'}
                  className="flex-1 min-w-[160px] bg-[#141925] border border-white/12 rounded-lg px-3 py-2 text-xs text-white placeholder-[#64748B]"
                />
                <button
                  type="button"
                  onClick={handleSaveCircuit}
                  disabled={draftRounds.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  disabled={draftRounds.length === 0}
                  onClick={() => {
                    onLaunchCamp({
                      id: `custom-run-${Date.now()}`,
                      nameAr: circuitName.trim() || 'دائرة مخصصة',
                      nameEn: circuitName.trim() || 'Custom Circuit',
                      descAr: '',
                      descEn: '',
                      level: 'pro',
                      rounds: draftRounds,
                    });
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{lang === 'ar' ? 'ابدأ الآن' : 'Launch'}</span>
                </button>
              </div>

              {/* Saved Circuits */}
              {savedCircuits.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                  <div className="text-xs font-bold text-[#94A3B8]">
                    {lang === 'ar' ? 'دوائرك المحفوظة:' : 'Saved Circuits:'}
                  </div>
                  {savedCircuits.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 bg-[#141925] border border-white/[0.08] rounded-xl px-3 py-2.5"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{c.nameAr}</div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {c.rounds.length} {lang === 'ar' ? 'جولات' : 'rounds'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onLaunchCamp(c);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-xs font-bold text-white cursor-pointer"
                        >
                          {lang === 'ar' ? 'تشغيل' : 'Run'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSaved(c.id)}
                          className="p-1.5 rounded-lg bg-[#7F1D1D]/50 text-[#FCA5A5] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
