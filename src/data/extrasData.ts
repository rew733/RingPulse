import type {
  BreathingPatternId,
  FightNightCareerRecord,
  FightNightOpponent,
  TrainingMode,
} from '../types/boxing';

export const FIGHT_NIGHT_CAREER_KEY = 'ringpulse_fight_night_career_v1';
export const WEEKLY_PLAN_DONE_KEY = 'ringpulse_weekly_plan_done_v1';

export const FIGHT_NIGHT_OPPONENTS: FightNightOpponent[] = [
  {
    id: 'tariq-spear',
    nameAr: 'طارق السالم',
    nameEn: 'Tariq Al-Salem',
    nicknameAr: 'الرمح الطويل',
    nicknameEn: 'The Long Spear',
    styleAr: 'ملاكم تقني طويل المدى (جاب ومسافات)',
    styleEn: 'Tall Technical Out-Boxer (Long Jab)',
    stance: 'orthodox',
    archetype: 'outboxer',
    pace: 'tactical',
    rounds: 3,
    roundSeconds: 120,
    difficulty: 1,
    heightLabelAr: 'طول القامة 188 سم • أرثوذكس',
    heightLabelEn: '188 cm Reach • Orthodox',
    weaknessAr: 'انزلق خارج الجاب وادخل بلكمة جسم ثم هوك علوي.',
    weaknessEn: 'Slip outside the jab, close distance, and attack the body.',
    accentHex: '#38BDF8',
  },
  {
    id: 'omar-hammer',
    nameAr: 'عمر حديد',
    nameEn: 'Omar Hadid',
    nicknameAr: 'المطرقة الضاغطة',
    nicknameEn: 'The Pressure Hammer',
    styleAr: 'ملاكم ضاغط يغلق المسافة ويهاجم الجسم',
    styleEn: 'Inside Pressure Fighter (Body & Hooks)',
    stance: 'orthodox',
    archetype: 'pressure',
    pace: 'realistic',
    rounds: 4,
    roundSeconds: 150,
    difficulty: 2,
    heightLabelAr: 'وزن متوسط • ضغط متواصل',
    heightLabelEn: 'Middleweight • Non-stop Pressure',
    weaknessAr: 'لا تثبت أمامه؛ استعمل الدوران (Pivot) والأبركت عند اندفاعه.',
    weaknessEn: 'Never stay stationary; pivot off angles and time the uppercut.',
    accentHex: '#F59E0B',
  },
  {
    id: 'rashid-southpaw',
    nameAr: 'راشد كمال',
    nameEn: 'Rashid Kamal',
    nicknameAr: 'الظل الأعسر',
    nicknameEn: 'The Southpaw Shadow',
    styleAr: 'ملاكم أعسر (Southpaw) يعتمد على الكاونتر السريع',
    styleEn: 'Tricky Southpaw Counter-Puncher',
    stance: 'southpaw',
    archetype: 'counter',
    pace: 'realistic',
    rounds: 4,
    roundSeconds: 150,
    difficulty: 3,
    heightLabelAr: 'أعسر (Southpaw) • رد فعل حاد',
    heightLabelEn: 'Southpaw Stance • Sharp Counters',
    weaknessAr: 'ابدأ بخدعة قبل الكروس المستقيم وتفادَ يساره الخلفي.',
    weaknessEn: 'Feint before firing the straight cross and watch the rear left.',
    accentHex: '#A855F7',
  },
  {
    id: 'sultan-champ',
    nameAr: 'سلطان المنصور',
    nameEn: 'Sultan Al-Mansour',
    nicknameAr: 'بطل الحزام بلا هزيمة',
    nicknameEn: 'Undisputed Belt Holder',
    styleAr: 'بطل متكامل يقرأ نمطك ويعاقب التكرار فوراً',
    styleEn: 'Complete Champion — Reads & Punishes Patterns',
    stance: 'orthodox',
    archetype: 'counter',
    pace: 'intense',
    rounds: 6,
    roundSeconds: 180,
    difficulty: 4,
    heightLabelAr: 'بطولة 6 جولات • إيقاع محترفين',
    heightLabelEn: '6-Round Title Bout • Pro Pace',
    weaknessAr: 'نوّع بين الرأس والجسم وحافظ على الحراسة العالية بعد كل كومبو.',
    weaknessEn: 'Mix head-body levels and snap hands back to guard after every combo.',
    accentHex: '#DC2626',
  },
];

export interface WeeklyPlanDay {
  dayIndex: number; // 0..6
  dayAr: string;
  dayEn: string;
  focusAr: string;
  focusEn: string;
  detailAr: string;
  detailEn: string;
  mode: TrainingMode;
  recommendedRounds: number;
  recommendedSec: number;
  durationLabelAr: string;
  durationLabelEn: string;
}

export const WEEKLY_TRAINING_PLAN: WeeklyPlanDay[] = [
  {
    dayIndex: 0,
    dayAr: 'السبت',
    dayEn: 'Saturday',
    focusAr: 'سرعة اليدين والإيقاع',
    focusEn: 'Hand Speed & Rhythm',
    detailAr: 'إحماء خفيف ثم 4 جولات كرة سرعة + ملاكمة ظل سريعة.',
    detailEn: 'Light warmup followed by 4 rounds of Speed Bag & crisp shadowboxing.',
    mode: 'speedbag',
    recommendedRounds: 4,
    recommendedSec: 120,
    durationLabelAr: '15 دقيقة',
    durationLabelEn: '15 min',
  },
  {
    dayIndex: 1,
    dayAr: 'الأحد',
    dayEn: 'Sunday',
    focusAr: 'قوة اللكمات والكيس الثقيل',
    focusEn: 'Power & Heavy Bag',
    detailAr: 'جولات تبديل إيقاع على الكيس الثقيل لرفع القوة والقدرة العضلية.',
    detailEn: 'Auto-switching Heavy Bag rounds targeting explosive power and stamina.',
    mode: 'heavybag',
    recommendedRounds: 5,
    recommendedSec: 180,
    durationLabelAr: '20 دقيقة',
    durationLabelEn: '20 min',
  },
  {
    dayIndex: 2,
    dayAr: 'الاثنين',
    dayEn: 'Monday',
    focusAr: 'حركة الرأس والتفادي البندولي',
    focusEn: 'Head Movement & Slip Bag',
    detailAr: 'تدريب الانزلاق والدحرجة مع كيس التفادي والرد بكاونتر نظيف.',
    detailEn: 'Pendulum slip rhythm with instant counter punches off the centerline.',
    mode: 'slipbag',
    recommendedRounds: 4,
    recommendedSec: 150,
    durationLabelAr: '15 دقيقة',
    durationLabelEn: '15 min',
  },
  {
    dayIndex: 3,
    dayAr: 'الثلاثاء',
    dayEn: 'Tuesday',
    focusAr: 'استشفاء نشط ونط حبل وإطالة',
    focusEn: 'Active Recovery & Jump Rope',
    detailAr: 'روتين نط حبل خفيف وإطالة أكتاف ووركين لاستعادة المرونة.',
    detailEn: 'Low-impact jump rope cadence and full shoulder/hip mobility flow.',
    mode: 'warmup',
    recommendedRounds: 3,
    recommendedSec: 120,
    durationLabelAr: '12 دقيقة',
    durationLabelEn: '12 min',
  },
  {
    dayIndex: 4,
    dayAr: 'الأربعاء',
    dayEn: 'Wednesday',
    focusAr: 'ذكاء القتال والاسبارنج التكتيكي',
    focusEn: 'Fight IQ & Tactical Sparring',
    detailAr: 'قراءة الهجمات وإدارة المسافة في جولات اسبارنج واقعية.',
    detailEn: 'Distance management, feints, and defensive reads in live sparring.',
    mode: 'sparring',
    recommendedRounds: 4,
    recommendedSec: 180,
    durationLabelAr: '18 دقيقة',
    durationLabelEn: '18 min',
  },
  {
    dayIndex: 5,
    dayAr: 'الخميس',
    dayEn: 'Thursday',
    focusAr: 'انفجار رد الفعل والكوبرا',
    focusEn: 'Reflex Burst & Cobra Bag',
    detailAr: 'رفع سرعة الاستجابة تحت الضغط وتفادي الارتداد الفوري.',
    detailEn: 'Milliseconds-level reaction bursts and reflex rebound slips.',
    mode: 'reaction',
    recommendedRounds: 4,
    recommendedSec: 120,
    durationLabelAr: '15 دقيقة',
    durationLabelEn: '15 min',
  },
  {
    dayIndex: 6,
    dayAr: 'الجمعة',
    dayEn: 'Friday',
    focusAr: 'كومبوهات إتقان وتهدئة',
    focusEn: 'Combo Mastery & Cool-Down',
    detailAr: 'تثبيت التوليفات الاحترافية بسرعة متدرجة ثم تهدئة وتنفس عميق.',
    detailEn: 'Groove sharp combinations at controlled tempo plus recovery breathing.',
    mode: 'combos',
    recommendedRounds: 3,
    recommendedSec: 150,
    durationLabelAr: '14 دقيقة',
    durationLabelEn: '14 min',
  },
];

export interface ProTimerPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  totalRounds: number;
  roundSeconds: number;
  restSeconds: number;
}

export const PRO_TIMER_PRESETS: ProTimerPreset[] = [
  {
    id: 'olympic',
    nameAr: 'ملاكمة أولمبية (هواة)',
    nameEn: 'Olympic Amateur',
    descAr: '3 جولات × 3 دقائق • راحة 60 ثانية',
    descEn: '3 Rounds × 3:00 • 60s Rest',
    totalRounds: 3,
    roundSeconds: 180,
    restSeconds: 60,
  },
  {
    id: 'pro12',
    nameAr: 'نزال محترفين كامل',
    nameEn: 'Pro 12-Round Fight',
    descAr: '12 جولة × 3 دقائق • راحة 60 ثانية',
    descEn: '12 Rounds × 3:00 • 60s Rest',
    totalRounds: 12,
    roundSeconds: 180,
    restSeconds: 60,
  },
  {
    id: 'hiit45',
    nameAr: 'تحدي HIIT مكثّف',
    nameEn: 'Explosive HIIT 45/15',
    descAr: '6 جولات × 45 ثانية • راحة 15 ثانية',
    descEn: '6 Rounds × 0:45 • 15s Rest',
    totalRounds: 6,
    roundSeconds: 45,
    restSeconds: 15,
  },
  {
    id: 'tech4',
    nameAr: 'جولات تقنية وتركيز',
    nameEn: 'Technical 2-Min Rounds',
    descAr: '4 جولات × دقيقتين • راحة 30 ثانية',
    descEn: '4 Rounds × 2:00 • 30s Rest',
    totalRounds: 4,
    roundSeconds: 120,
    restSeconds: 30,
  },
];

export interface BreathingPatternSpec {
  id: BreathingPatternId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  phases: { labelAr: string; labelEn: string; seconds: number; kind: 'inhale' | 'hold' | 'exhale' }[];
}

export const BREATHING_PATTERNS: BreathingPatternSpec[] = [
  {
    id: 'combat_exhale',
    nameAr: 'زفير اللكمات الحاد (تش-تش)',
    nameEn: 'Combat Punch Exhale (Sharp Snap)',
    descAr: 'شهيق سريع من الأنف ثم زفير حاد قصير يشد عضلات البطن مع كل لكمة.',
    descEn: 'Quick nasal inhale followed by crisp core-bracing exhale on every strike.',
    phases: [
      { labelAr: 'شهيق أنفي سريع', labelEn: 'Quick Nasal Inhale', seconds: 1, kind: 'inhale' },
      { labelAr: 'زفير حاد (لكمة!)', labelEn: 'Sharp Exhale (Punch!)', seconds: 1, kind: 'exhale' },
    ],
  },
  {
    id: 'corner_reset',
    nameAr: 'استرجاع الزاوية (4-2-6)',
    nameEn: 'Corner Recovery (4-2-6)',
    descAr: 'يخفض نبض القلب بسرعة بين الجولات ويمنع الشد العضلي.',
    descEn: 'Rapidly drops heart rate between rounds and flushes shoulder tension.',
    phases: [
      { labelAr: 'شهيق عميق من الأنف', labelEn: 'Deep Nasal Inhale', seconds: 4, kind: 'inhale' },
      { labelAr: 'ثبات هادئ', labelEn: 'Calm Hold', seconds: 2, kind: 'hold' },
      { labelAr: 'زفير بطيء من الفم', labelEn: 'Slow Mouth Exhale', seconds: 6, kind: 'exhale' },
    ],
  },
  {
    id: 'box_recovery',
    nameAr: 'التنفس المربّع (4-4-4-4)',
    nameEn: 'Box Breathing Focus (4-4-4-4)',
    descAr: 'تركيز ذهني عالٍ قبل النزال وتثبيت أعصاب الملاكم.',
    descEn: 'Pre-fight mental lock-in for steady composure under fire.',
    phases: [
      { labelAr: 'شهيق منتظم', labelEn: 'Steady Inhale', seconds: 4, kind: 'inhale' },
      { labelAr: 'ثبات', labelEn: 'Hold Full', seconds: 4, kind: 'hold' },
      { labelAr: 'زفير منتظم', labelEn: 'Steady Exhale', seconds: 4, kind: 'exhale' },
      { labelAr: 'ثبات فارغ', labelEn: 'Hold Empty', seconds: 4, kind: 'hold' },
    ],
  },
];

export const DEFAULT_CAREER_RECORD: FightNightCareerRecord = {
  wins: 0,
  losses: 0,
  draws: 0,
  knockouts: 0,
  defeatedIds: [],
  history: [],
};

export function loadFightNightCareer(): FightNightCareerRecord {
  try {
    const raw = localStorage.getItem(FIGHT_NIGHT_CAREER_KEY);
    if (!raw) return DEFAULT_CAREER_RECORD;
    const parsed = JSON.parse(raw) as Partial<FightNightCareerRecord>;
    return {
      wins: parsed.wins ?? 0,
      losses: parsed.losses ?? 0,
      draws: parsed.draws ?? 0,
      knockouts: parsed.knockouts ?? 0,
      defeatedIds: Array.isArray(parsed.defeatedIds) ? parsed.defeatedIds : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return DEFAULT_CAREER_RECORD;
  }
}

export function saveFightNightCareer(record: FightNightCareerRecord) {
  try {
    localStorage.setItem(FIGHT_NIGHT_CAREER_KEY, JSON.stringify(record));
  } catch {
    // ignore storage quota
  }
}

export function loadWeeklyPlanDone(): number[] {
  try {
    const raw = localStorage.getItem(WEEKLY_PLAN_DONE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function saveWeeklyPlanDone(days: number[]) {
  try {
    localStorage.setItem(WEEKLY_PLAN_DONE_KEY, JSON.stringify(days));
  } catch {
    // ignore
  }
}
