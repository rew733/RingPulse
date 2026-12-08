import type {
  ChallengeRecords,
  ConditioningPreset,
  HeavyBagPhase,
  MoveId,
  ReactionCueTone,
  SparringArchetype,
  SparringHudState,
  StickAttackType,
  TacticsSignalType,
  TrainingSettings,
} from '../types/boxing';
import { BOXING_MOVES } from './boxingData';
import { SPARRING_ARCHETYPES } from '../engine/sparringAI';

export const SETTINGS_KEY = 'ringpulse_settings_v7';
export const CUSTOM_COMBOS_KEY = 'ringpulse_custom_combos_v1';
export const HISTORY_KEY = 'ringpulse_session_history_v1';
export const CHALLENGE_RECORDS_KEY = 'ringpulse_challenge_records_v1';

export const DEFAULT_SETTINGS: TrainingSettings = {
  lang: 'ar',
  stance: 'orthodox',
  skin: 'athletic',
  fighterSource: '3d',
  activeVideoPackId: null,
  arena: 'championship',
  cameraPreset: 'front',
  roundSeconds: 180,
  restSeconds: 45,
  totalRounds: 3,
  tempoSpeed: 0.95,
  soundEnabled: true,
  voiceCoachEnabled: true,
  voiceCoachLang: 'en',
  voiceCalloutFormat: 'names',
  shadowVoiceStyle: 'each_move',
  fighterStyle: 'balanced',
  beatShadowEnabled: true,
  guardAlertEnabled: true,
  audioOnlyMode: false,
  mirrorView: false,
  mittRepeatMode: 'varied',
  stickSpeed: 'medium',
  stickAudioMode: 'dodge',
  stickComboMode: true,
  timingRopeSpeed: 'medium',
  doubleEndTension: 'standard',
  heavyBagSwitchSec: 30,
  drillEnabled: false,
  drillTargetReps: 10,
  metronomeEnabled: false,
  metronomeBpm: 96,
  metronomeBeatsPerBar: 4,
  calloutFilterEnabled: false,
  calloutAllowedMoves: ['jab', 'cross', 'lead_hook', 'rear_hook', 'slip_left', 'slip_right'],
  breathCueEnabled: false,
  footworkCompassEnabled: true,
  weightKg: 75,
  sparringArchetype: 'outboxer',
  sparringPace: 'realistic',
  sparringRangeMode: 'auto',
  shadowRangeMastery: false,
  sparringVoiceHint: false,
  videoSyncOffsetMs: 0,
  tenSecondClapperEnabled: true,
  formCheckAlertsEnabled: true,
  championshipFinisherEnabled: true,
  championshipFinisherBoost: 25,
};

export function buildCustomFilteredMoves(
  allowedMoves: Exclude<MoveId, 'idle'>[] | undefined,
  punchesOnly: boolean
): Exclude<MoveId, 'idle'>[] {
  const basePool: Exclude<MoveId, 'idle'>[] =
    Array.isArray(allowedMoves) && allowedMoves.length > 0
      ? allowedMoves
      : ['jab', 'cross', 'lead_hook', 'rear_hook'];
  const filteredPool = punchesOnly
    ? basePool.filter(
        (m) => BOXING_MOVES[m]?.category === 'punch' || BOXING_MOVES[m]?.category === 'body'
      )
    : basePool;
  const pool: Exclude<MoveId, 'idle'>[] =
    filteredPool.length > 0 ? filteredPool : ['jab', 'cross'];

  const targetLen = pool.length === 1 ? 2 : 2 + Math.floor(Math.random() * 3); // 2 to 4 moves
  const result: Exclude<MoveId, 'idle'>[] = [];
  for (let i = 0; i < targetLen; i += 1) {
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (
      pool.length > 1 &&
      i >= 2 &&
      result[i - 1] === pick &&
      result[i - 2] === pick
    ) {
      const alternatives = pool.filter((m) => m !== pick);
      pick = alternatives[Math.floor(Math.random() * alternatives.length)];
    }
    result.push(pick);
  }
  return result;
}

export function makeInitialSparringHud(
  archetype: SparringArchetype,
  live = false
): SparringHudState {
  const prof = SPARRING_ARCHETYPES[archetype];
  return {
    playerHp: 100,
    opponentHp: 100,
    score: 0,
    playerHits: 0,
    oppHits: 0,
    playerBlocks: 0,
    oppBlocks: 0,
    comboChain: 0,
    playerRoundScore: 10,
    oppRoundScore: 10,
    archetype,
    range: prof.preferredRange,
    rangeAccuracy: 100,
    rangeOptimalHits: 0,
    rangeTotalStrikes: 0,
    lastRangeQuality: null,
    phase: live ? 'guard' : 'idle',
    adaptNoteAr: live ? `${prof.nameAr}: ${prof.tagAr}` : 'اختر أسلوب الخصم واضغط ابدأ',
    adaptNoteEn: live ? `${prof.nameEn}: ${prof.tagEn}` : 'Pick opponent style and press Start',
    statusAr: live
      ? 'جولة حية — بادر بالهجوم أو اقرأ حركة الخصم!'
      : 'اضغط ابدأ لبدء اسبارنج تكيّفي قريب',
    statusEn: live
      ? 'Round live — take initiative or read the opponent!'
      : 'Press Start to begin Close-Up AI Sparring',
  };
}

export const DEFAULT_CHALLENGE_RECORDS: ChallengeRecords = {
  pyramidBestStep: 0,
  burnout60BestStrikes: 0,
  ironGuardBestSec: 0,
};

export const PYRAMID_LADDER: Exclude<MoveId, 'idle'>[][] = [
  ['jab'],
  ['jab', 'cross'],
  ['jab', 'cross', 'lead_hook'],
  ['jab', 'cross', 'lead_hook', 'cross'],
  ['jab', 'cross', 'lead_hook', 'cross', 'lead_uppercut'],
  ['jab', 'cross', 'lead_hook', 'cross', 'lead_uppercut', 'rear_hook'],
  ['jab', 'cross', 'lead_hook', 'cross', 'lead_uppercut'],
  ['jab', 'cross', 'lead_hook', 'cross'],
  ['jab', 'cross', 'lead_hook'],
  ['jab', 'cross'],
  ['jab'],
];

export interface ConditioningStep {
  exerciseAr: string;
  exerciseEn: string;
  subCueAr: string;
  subCueEn: string;
  isWork: boolean;
  durationSec: number;
  kcalPerMin: number;
}

export const CONDITIONING_PROGRAMS: Record<ConditioningPreset, ConditioningStep[]> = {
  jumprope: [
    {
      exerciseAr: 'وثب أساسي خفيف',
      exerciseEn: 'Basic Boxer Bounce',
      subCueAr: 'حافظ على خفة الكاحلين ومرفقيك قريبين من الجذع',
      subCueEn: 'Stay light on balls of feet, elbows tucked tight',
      isWork: true,
      durationSec: 30,
      kcalPerMin: 11,
    },
    {
      exerciseAr: 'تبديل القدمين (Boxer Shuffle)',
      exerciseEn: 'Boxer Foot Shuffle',
      subCueAr: 'انقل وزنك بسلاسة بين القدم اليمنى واليسرى',
      subCueEn: 'Shift weight smoothly foot to foot in fighting rhythm',
      isWork: true,
      durationSec: 30,
      kcalPerMin: 12,
    },
    {
      exerciseAr: 'رفع الركبتين العالي',
      exerciseEn: 'High Knees Rope Sprint',
      subCueAr: 'ارفع ركبتيك بسرعة مع تنفس منتظم',
      subCueEn: 'Drive knees high with crisp rhythmic breathing',
      isWork: true,
      durationSec: 30,
      kcalPerMin: 14,
    },
    {
      exerciseAr: 'حركة جانبية (يمين / يسار)',
      exerciseEn: 'Side-to-Side Lateral Hops',
      subCueAr: 'احمِ توازنك وخطواتك الجانبية داخل الحلبة',
      subCueEn: 'Build lateral ring balance with crisp side hops',
      isWork: true,
      durationSec: 30,
      kcalPerMin: 12,
    },
    {
      exerciseAr: 'قفز مزدوج / سرعة قصوى',
      exerciseEn: 'Double-Under / Max Speed Sprint',
      subCueAr: 'انفجار سرعة كامل لمدة 30 ثانية!',
      subCueEn: 'Full speed explosion for 30 seconds!',
      isWork: true,
      durationSec: 30,
      kcalPerMin: 15.5,
    },
    {
      exerciseAr: 'تهدئة حبل خفيفة',
      exerciseEn: 'Light Recovery Skip',
      subCueAr: 'خفف الإيقاع وتنفس بعمق للاستعداد للجولة',
      subCueEn: 'Smooth cadence and deep inhales to prime for rounds',
      isWork: true,
      durationSec: 30,
      kcalPerMin: 9.5,
    },
  ],
  tabata: [
    { exerciseAr: 'بيربيز قتالي (Burpees)', exerciseEn: 'Combat Burpees', subCueAr: 'انزل بحدة واقفز بوضع القتال', subCueEn: 'Explosive drop and snap up into guard', isWork: true, durationSec: 20, kcalPerMin: 15 },
    { exerciseAr: 'استراحة قصيرة', exerciseEn: 'Quick Rest', subCueAr: 'تنفس بعمق — التمرين التالي: تسلق الجبل', subCueEn: 'Deep breath — Next: Mountain Climbers', isWork: false, durationSec: 10, kcalPerMin: 3 },
    { exerciseAr: 'تسلق الجبل السريع', exerciseEn: 'Fast Mountain Climbers', subCueAr: 'شد البطن وحرّك الركبتين بأقصى سرعة', subCueEn: 'Tight core, drive knees straight through', isWork: true, durationSec: 20, kcalPerMin: 13.5 },
    { exerciseAr: 'استراحة قصيرة', exerciseEn: 'Quick Rest', subCueAr: 'استعد لسرعة اللكمات المستقيمة 1-2', subCueEn: 'Get ready for 1-2 Straight Flurry', isWork: false, durationSec: 10, kcalPerMin: 3 },
    { exerciseAr: 'عاصفة لكمات 1-2 بأقصى سرعة', exerciseEn: 'Max-Speed 1-2 Flurry', subCueAr: 'لكمات مستقيمة متواصلة بدون توقف!', subCueEn: 'Nonstop rapid straight punches!', isWork: true, durationSec: 20, kcalPerMin: 13 },
    { exerciseAr: 'استراحة قصيرة', exerciseEn: 'Quick Rest', subCueAr: 'استعد لقفز القرفصاء الانفجاري', subCueEn: 'Next: Jump Squats', isWork: false, durationSec: 10, kcalPerMin: 3 },
    { exerciseAr: 'سكوات قفز انفجاري', exerciseEn: 'Explosive Jump Squats', subCueAr: 'قوة الساقين والورك لتوليد اللكمات القاضية', subCueEn: 'Build leg drive for knockout torque', isWork: true, durationSec: 20, kcalPerMin: 14 },
    { exerciseAr: 'استراحة قصيرة', exerciseEn: 'Quick Rest', subCueAr: 'استعد لضغط الملاكمة السريع', subCueEn: 'Next: Boxer Push-ups', isWork: false, durationSec: 10, kcalPerMin: 3 },
    { exerciseAr: 'ضغط انفجاري (Push-ups)', exerciseEn: 'Explosive Push-ups', subCueAr: 'ادفع بقوة وحافظ على استقامة الجذع', subCueEn: 'Crisp lockout, solid core', isWork: true, durationSec: 20, kcalPerMin: 12.5 },
    { exerciseAr: 'استراحة قصيرة', exerciseEn: 'Quick Rest', subCueAr: 'استعد لرفع الركبتين مع لكمات صاعدة', subCueEn: 'Next: High Knees + Uppercuts', isWork: false, durationSec: 10, kcalPerMin: 3 },
    { exerciseAr: 'ركبتان عاليتان + أبركت سريع', exerciseEn: 'High Knees + Fast Uppercuts', subCueAr: 'اقلب الكتفين مع كل أبركت!', subCueEn: 'Roll shoulders with rapid shoeshine uppercuts!', isWork: true, durationSec: 20, kcalPerMin: 14.5 },
    { exerciseAr: 'استراحة قصيرة', exerciseEn: 'Quick Rest', subCueAr: 'استعد لبلانك لمس الكتفين', subCueEn: 'Next: Plank Shoulder Taps', isWork: false, durationSec: 10, kcalPerMin: 3 },
    { exerciseAr: 'بلانك لمس الكتفين', exerciseEn: 'Plank Shoulder Taps', subCueAr: 'ثبات كامل للورك والجذع دون تمايل', subCueEn: 'Keep hips locked square without rocking', isWork: true, durationSec: 20, kcalPerMin: 10.5 },
    { exerciseAr: 'استراحة قصيرة', exerciseEn: 'Quick Rest', subCueAr: 'الجولة الأخيرة: عاصفة شاملة!', subCueEn: 'Final blitz coming up!', isWork: false, durationSec: 10, kcalPerMin: 3 },
    { exerciseAr: 'عاصفة شاملة أخيرة (All-Out)', exerciseEn: 'Final All-Out Blitz', subCueAr: 'أعطِ كل طاقتك حتى جرس النهاية!', subCueEn: 'Empty the gas tank until the final bell!', isWork: true, durationSec: 20, kcalPerMin: 15.5 },
    { exerciseAr: 'نهاية التاباتا — تنفس!', exerciseEn: 'Tabata Done — Breathe!', subCueAr: 'ارفع ذراعيك وخذ شهيقاً عميقاً', subCueEn: 'Hands overhead, slow recovery breath', isWork: false, durationSec: 10, kcalPerMin: 3 },
  ],
  cooldown: [
    { exerciseAr: 'تمدد الأكتاف والذراعين', exerciseEn: 'Cross-Body Shoulder Stretch', subCueAr: 'بدّل بين الذراع اليمنى واليسرى بلطف', subCueEn: 'Hold 15s per arm to release deltoid tension', isWork: false, durationSec: 30, kcalPerMin: 3.5 },
    { exerciseAr: 'فتح الصدر والظهر العلوي', exerciseEn: 'Chest & Upper Back Opener', subCueAr: 'اشبك يديك خلف ظهرك وافتح القفص الصدري', subCueEn: 'Clasp hands behind back and open chest wide', isWork: false, durationSec: 30, kcalPerMin: 3.5 },
    { exerciseAr: 'إرخاء الرقبة والكتفين', exerciseEn: 'Neck & Trap Release', subCueAr: 'حركات بطيئة جداً يميناً ويساراً بدون شد', subCueEn: 'Gentle side tilts to ease guard tension', isWork: false, durationSec: 30, kcalPerMin: 3 },
    { exerciseAr: 'تمدد الورك والفخذين', exerciseEn: 'Deep Hip Flexor Lunge', subCueAr: 'افتح الورك لاستعادة مرونة حركة القدمين', subCueEn: 'Open hips for crisp pivoting & footwork', isWork: false, durationSec: 30, kcalPerMin: 4 },
    { exerciseAr: 'تمدد أوتار الركبة وأسفل الظهر', exerciseEn: 'Hamstring & Lower Back Fold', subCueAr: 'ازفر ببطء مع النزول نحو أطراف الأصابع', subCueEn: 'Exhale slowly into a relaxed forward fold', isWork: false, durationSec: 30, kcalPerMin: 3.5 },
    { exerciseAr: 'تنفس الملاكم (4-4-4)', exerciseEn: 'Boxer Recovery Breathing (4-4-4)', subCueAr: 'شهيق 4ث — حبس 4ث — زفير بطيء 4ث', subCueEn: 'Inhale 4s — Hold 4s — Slow exhale 4s', isWork: false, durationSec: 30, kcalPerMin: 2.5 },
  ],
};

export const REACTION_CUES: {
  tone: ReactionCueTone;
  actionType: 'strike' | 'dodge';
  promptAr: string;
  promptEn: string;
  speakAr: string;
  speakEn: string;
}[] = [
  {
    tone: 'green',
    actionType: 'strike',
    promptAr: 'اضرب 1-2 الآن!',
    promptEn: 'STRIKE 1-2 NOW!',
    speakAr: 'اضرب جاب كروس!',
    speakEn: 'Strike one two!',
  },
  {
    tone: 'amber',
    actionType: 'strike',
    promptAr: 'هوك سريع الآن!',
    promptEn: 'FAST HOOK NOW!',
    speakAr: 'هوك سريع!',
    speakEn: 'Fast hook!',
  },
  {
    tone: 'red',
    actionType: 'dodge',
    promptAr: 'انزلق وتفادَ!',
    promptEn: 'SLIP & EVADE!',
    speakAr: 'انزلق الآن!',
    speakEn: 'Slip now!',
  },
  {
    tone: 'blue',
    actionType: 'dodge',
    promptAr: 'انخفض بسرعة!',
    promptEn: 'DUCK LOW NOW!',
    speakAr: 'انخفض الآن!',
    speakEn: 'Duck low!',
  },
];

export const STICK_TYPES: StickAttackType[] = ['jab', 'cross', 'lead_hook', 'rear_hook', 'uppercut'];
export const BAG_PHASE_ORDER: HeavyBagPhase[] = ['power', 'speed', 'volume', 'burnout'];
export const TACTICS_SIGNAL_TYPES: TacticsSignalType[] = [
  'green_left',
  'green_right',
  'red_evade',
  'yellow_back',
];

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function loadArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getMoveMittSide(
  move: Exclude<MoveId, 'idle'>,
  stance: 'orthodox' | 'southpaw'
): 'left' | 'right' {
  const lead = stance === 'orthodox' ? 'left' : 'right';
  const rear = stance === 'orthodox' ? 'right' : 'left';
  if (move === 'jab' || move === 'lead_hook' || move === 'lead_uppercut' || move === 'body_left') {
    return lead;
  }
  return rear;
}

export function formatRoundClock(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
