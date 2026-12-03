import type { CampRoundSpec, Stance, StructuredCamp } from '../types/boxing';

export const ONBOARDING_STORAGE_KEY = 'ringpulse_onboarding_v1';

export type FighterLevel = 'beginner' | 'intermediate' | 'pro';
export type TrainingGoal = 'fitness' | 'technique' | 'defense' | 'sparring';

export interface OnboardingPreferences {
  completed: boolean;
  level: FighterLevel;
  goal: TrainingGoal;
  updatedAt: number;
}

export const DEFAULT_ONBOARDING_PREFS: OnboardingPreferences = {
  completed: false,
  level: 'intermediate',
  goal: 'technique',
  updatedAt: 0,
};

export function loadOnboardingPrefs(): OnboardingPreferences {
  try {
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return DEFAULT_ONBOARDING_PREFS;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_ONBOARDING_PREFS;
    const level: FighterLevel =
      parsed.level === 'beginner' || parsed.level === 'pro' ? parsed.level : 'intermediate';
    const goal: TrainingGoal =
      parsed.goal === 'fitness' ||
      parsed.goal === 'defense' ||
      parsed.goal === 'sparring'
        ? parsed.goal
        : 'technique';
    return {
      completed: Boolean(parsed.completed),
      level,
      goal,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return DEFAULT_ONBOARDING_PREFS;
  }
}

export function saveOnboardingPrefs(prefs: OnboardingPreferences): void {
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLevelDefaults(level: FighterLevel): {
  roundSeconds: number;
  speed: number;
  roundsCount: number;
  labelAr: string;
  labelEn: string;
} {
  if (level === 'beginner') {
    return {
      roundSeconds: 120,
      speed: 0.85,
      roundsCount: 3,
      labelAr: 'مبتدئ',
      labelEn: 'Beginner',
    };
  }
  if (level === 'pro') {
    return {
      roundSeconds: 180,
      speed: 1.2,
      roundsCount: 5,
      labelAr: 'محترف',
      labelEn: 'Pro',
    };
  }
  return {
    roundSeconds: 150,
    speed: 1.0,
    roundsCount: 4,
    labelAr: 'متوسط',
    labelEn: 'Intermediate',
  };
}

export function getGoalLabel(goal: TrainingGoal): { ar: string; en: string } {
  switch (goal) {
    case 'fitness':
      return { ar: 'لياقة وحرق دهون', en: 'Fitness & Fat Burn' };
    case 'defense':
      return { ar: 'دفاع ورد فعل', en: 'Defense & Reflexes' };
    case 'sparring':
      return { ar: 'إسبارنج وقتال', en: 'Sparring & Fight IQ' };
    default:
      return { ar: 'تقنية وكومبوهات', en: 'Technique & Combos' };
  }
}

const MODE_LABELS: Record<CampRoundSpec['mode'], { ar: string; en: string; restAr: string; restEn: string }> = {
  conditioning: {
    ar: 'إحماء نط الحبل وحركة القدمين',
    en: 'Jump Rope & Footwork Warm-up',
    restAr: 'تنفس عميق وتدوير الأكتاف',
    restEn: 'Deep breathing & shoulder rolls',
  },
  shadow: {
    ar: 'ملاكمة الظل والإيقاع',
    en: 'Shadowboxing Rhythm',
    restAr: 'تثبيت الحراسة مع شهيق وزفير منتظم',
    restEn: 'Hold high guard with steady breathing',
  },
  heavybag: {
    ar: 'قوة الكيس الثقيل',
    en: 'Heavy Bag Power',
    restAr: 'إرخاء الذراعين وحركة قدم خفيفة',
    restEn: 'Shake out arms & light bounce',
  },
  mitts: {
    ar: 'كومبوهات الكف الدقيقة',
    en: 'Precision Focus Mitts',
    restAr: 'مراجعة تركيبة 1-2-3 ببطء',
    restEn: 'Visualize clean 1-2-3 mechanics',
  },
  cobra: {
    ar: 'ارتداد كيس الكوبرا',
    en: 'Cobra Reflex Bag',
    restAr: 'تركيز بصري وتنفس هادئ',
    restEn: 'Visual focus & calm exhale',
  },
  doubleend: {
    ar: 'الكرة المزدوجة (توقيت ودقة)',
    en: 'Double-End Bag 3D',
    restAr: 'إرخاء الكتفين والتركيز على الإيقاع',
    restEn: 'Relax shoulders & lock visual rhythm',
  },
  speedbag: {
    ar: 'إيقاع كرة السرعة',
    en: 'Speed Bag Rhythm',
    restAr: 'إطالة خفيفة للكتفين والرسغين',
    restEn: 'Light shoulder & wrist stretch',
  },
  slipbag: {
    ar: 'تفادي الكيس البندولي',
    en: 'Maize Slip Bag',
    restAr: 'حركة رأس بطيئة يميناً ويساراً',
    restEn: 'Slow head slips left and right',
  },
  sticks: {
    ar: 'تفادي العصي السريعة',
    en: 'Sparring Sticks Evade',
    restAr: 'تثبيت الذقن ورفع المرفقين',
    restEn: 'Tuck chin & reset high guard',
  },
  timingrope: {
    ar: 'حبل التوقيت والكيس',
    en: 'Timing Rope & Bag',
    restAr: 'شهيق عميق واستعادة الإيقاع',
    restEn: 'Deep breath & rhythm reset',
  },
  counter: {
    ar: 'التفادي والكاونتر الفوري',
    en: 'Slip & Counter Flow',
    restAr: 'تمرين ظل بطيء للضربة المرتدة',
    restEn: 'Slow shadow counter reps',
  },
  tactics: {
    ar: 'قراءة الخدع والتكتيك',
    en: 'Tactics & Feint IQ',
    restAr: 'استرخاء عضلي وتركيز ذهني',
    restEn: 'Relax muscles & sharpen focus',
  },
  reaction: {
    ar: 'انفجار رد الفعل',
    en: 'Reaction Burst',
    restAr: 'تنفس بطيء لخفض النبض',
    restEn: 'Slow nasal inhale to lower HR',
  },
  sparring: {
    ar: 'إسبارنج ذكي حي',
    en: 'Live Adaptive AI Sparring',
    restAr: 'تهدئة وإطالة خفيفة بعد النزال',
    restEn: 'Cool down & light stretch',
  },
  headfoot: {
    ar: 'حركة الرأس والقدمين',
    en: 'Head & Footwork Angles',
    restAr: 'ثبات على الأمشاط وتنفس منتظم',
    restEn: 'Stay light on toes & breathe',
  },
  combos: {
    ar: 'إتقان الكومبوهات',
    en: 'Combo Mastery',
    restAr: 'إعادة ضبط الوقفة والتوازن',
    restEn: 'Reset stance & balance',
  },
  warmup: {
    ar: 'إحماء ديناميكي للمفاصل',
    en: 'Dynamic Joint Warm-up',
    restAr: 'استعداد كامل للجولة القادمة',
    restEn: 'Prepare stance for next round',
  },
  fightiq: {
    ar: 'ذكاء القتال وسيناريوهات الحلبة',
    en: 'Fight IQ Scenarios',
    restAr: 'تحليل هادئ وتنفس عميق',
    restEn: 'Calm mental review & breath',
  },
};

interface DailyTemplate {
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  modes: CampRoundSpec['mode'][];
}

const DAILY_TEMPLATES: Record<TrainingGoal, DailyTemplate[]> = {
  fitness: [
    {
      titleAr: 'حرق السعرات والكيس الثقيل',
      titleEn: 'Heavy Bag Metabolic Burn',
      descAr: 'جولات متصاعدة تجمع بين نط الحبل، الكيس الثقيل، وكرة السرعة لرفع التحمل.',
      descEn: 'Progressive conditioning mixing jump rope, heavy bag bursts, and speed bag.',
      modes: ['conditioning', 'heavybag', 'speedbag', 'reaction', 'heavybag'],
    },
    {
      titleAr: 'إيقاع الظل والانفجار العضلي',
      titleEn: 'High-Output Shadow & Cobra',
      descAr: 'وتيرة عالية متواصلة بين الظل والكوبرا وحبل التوقيت لحرق أقصى طاقة.',
      descEn: 'Non-stop tempo across shadowboxing, cobra bag, and timing rope.',
      modes: ['conditioning', 'shadow', 'cobra', 'timingrope', 'conditioning'],
    },
  ],
  technique: [
    {
      titleAr: 'إتقان الكومبو وكفوف المدرب',
      titleEn: 'Precision Mitts & Combo Flow',
      descAr: 'صقل دقة اللكمات المتسلسلة والتوازن وحركة الزوايا بوقفتك القتالية.',
      descEn: 'Sharpen crisp punch chains, balance, and clean angles in your stance.',
      modes: ['shadow', 'mitts', 'combos', 'heavybag', 'headfoot'],
    },
    {
      titleAr: 'توقيت اللكمة وحبل الإيقاع',
      titleEn: 'Timing Rope & Rhythm Mastery',
      descAr: 'جلسة تقنية تركز على التوقيت الدقيق بين الكف وحبل التوقيت وكرة السرعة.',
      descEn: 'Technical session sharpening timing across mitts, timing rope, and speed bag.',
      modes: ['shadow', 'speedbag', 'timingrope', 'mitts', 'combos'],
    },
  ],
  defense: [
    {
      titleAr: 'درع الحراسة وتفادي العصي',
      titleEn: 'Iron Guard & Stick Evasion',
      descAr: 'تطوير الانزلاق والدوران تحت اللكمات مع ردود فعل سريعة ومرتدات نظيفة.',
      descEn: 'Build slick slips, rolls, and instant counters under realistic stick pressure.',
      modes: ['headfoot', 'slipbag', 'sticks', 'counter', 'tactics'],
    },
    {
      titleAr: 'قراءة الخدع والكاونتر الذكي',
      titleEn: 'Feint Reading & Sharp Counters',
      descAr: 'تدريب العين على كشف خدع الخصم والرد بلكمات مرتدة في اللحظة المثالية.',
      descEn: 'Train your eyes to read feints and fire crisp counters on the exact beat.',
      modes: ['shadow', 'slipbag', 'tactics', 'timingrope', 'counter'],
    },
  ],
  sparring: [
    {
      titleAr: 'معسكر النزال والإسبارنج الذكي',
      titleEn: 'Fight Night Sparring Prep',
      descAr: 'تدرّج احترافي من الكف والتكتيك وصولاً لجولات إسبارنج واقعية ضد الذكاء الاصطناعي.',
      descEn: 'Pro progression from mitts and tactics straight into adaptive AI sparring.',
      modes: ['shadow', 'mitts', 'tactics', 'sparring', 'sparring'],
    },
    {
      titleAr: 'ضغط الحلبة والتفادي تحت النار',
      titleEn: 'Ring Pressure & Counter Sparring',
      descAr: 'تجهيز شامل للكاونتر وتفادي العصي ثم جولات إسبارنج كاملة الإيقاع.',
      descEn: 'Full prep across sticks, counters, and live high-IQ sparring rounds.',
      modes: ['conditioning', 'sticks', 'counter', 'sparring', 'sparring'],
    },
  ],
};

export interface DailyRecommendedWorkout {
  camp: StructuredCamp;
  totalMinutes: number;
  roundsCount: number;
  roundSeconds: number;
  recommendedSpeed: number;
  stance: Stance;
  level: FighterLevel;
  goal: TrainingGoal;
  modeNamesAr: string[];
  modeNamesEn: string[];
}

export function buildDailyRecommendedWorkout(
  prefs: OnboardingPreferences,
  stance: Stance,
  dayIndex: number = new Date().getDay()
): DailyRecommendedWorkout {
  const defaults = getLevelDefaults(prefs.level);
  const templates = DAILY_TEMPLATES[prefs.goal];
  const tpl = templates[Math.abs(dayIndex) % templates.length];
  const selectedModes = tpl.modes.slice(0, defaults.roundsCount);

  const rounds: CampRoundSpec[] = selectedModes.map((mode) => {
    const meta = MODE_LABELS[mode];
    return {
      mode,
      titleAr: meta.ar,
      titleEn: meta.en,
      durationSec: defaults.roundSeconds,
      restDrillAr: meta.restAr,
      restDrillEn: meta.restEn,
    };
  });

  const totalSec =
    rounds.reduce((sum, r) => sum + r.durationSec, 0) + Math.max(0, rounds.length - 1) * 30;
  const totalMinutes = Math.max(4, Math.round(totalSec / 60));

  const camp: StructuredCamp = {
    id: `daily-${prefs.goal}-${prefs.level}-${dayIndex}`,
    nameAr: tpl.titleAr,
    nameEn: tpl.titleEn,
    descAr: tpl.descAr,
    descEn: tpl.descEn,
    level: prefs.level,
    rounds,
  };

  return {
    camp,
    totalMinutes,
    roundsCount: rounds.length,
    roundSeconds: defaults.roundSeconds,
    recommendedSpeed: defaults.speed,
    stance,
    level: prefs.level,
    goal: prefs.goal,
    modeNamesAr: rounds.map((r) => r.titleAr),
    modeNamesEn: rounds.map((r) => r.titleEn),
  };
}
