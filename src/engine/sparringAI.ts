import type {
  MoveId,
  RangeMasteryMode,
  RangeMatchQuality,
  SparringArchetype,
  SparringPace,
  SparringRange,
  SparringVisualAction,
} from '../types/boxing';

export interface RangeProfile {
  id: SparringRange;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  weaponsAr: string;
  weaponsEn: string;
  cueAr: string;
  cueEn: string;
  voiceAr: string;
  voiceEn: string;
  colorHex: string;
  ringHex: number;
  depthZ: number;
}

export const RANGE_PROFILES: Record<SparringRange, RangeProfile> = {
  long: {
    id: 'long',
    nameAr: 'مسافة بعيدة',
    nameEn: 'Long Range',
    shortAr: 'بعيد',
    shortEn: 'LONG',
    weaponsAr: '1-2 مستقيمة وجاب استطلاعي',
    weaponsEn: 'Long Jabs & Straight 1-2',
    cueAr: 'مسافة بعيدة — استعمل الجاب والكروس (1-2)!',
    cueEn: 'Long Range — Snappy Jabs & Crosses (1-2)!',
    voiceAr: 'مسافة بعيدة! جاب كروس!',
    voiceEn: 'Long range! Snap the one two!',
    colorHex: '#38BDF8',
    ringHex: 0x38bdf8,
    depthZ: -0.34,
  },
  mid: {
    id: 'mid',
    nameAr: 'مسافة متوسطة',
    nameEn: 'Mid Pocket',
    shortAr: 'متوسط',
    shortEn: 'MID',
    weaponsAr: 'كروس وهوكات وكاونتر سريع',
    weaponsEn: 'Cross, Hooks & Sharp Counters',
    cueAr: 'مسافة متوسطة — كومبو 1-2-3 وانزلاق كاونتر!',
    cueEn: 'Mid Pocket — 1-2-3 & Slip Counters!',
    voiceAr: 'مسافة متوسطة! اضرب الكومبو!',
    voiceEn: 'Mid pocket! Fire the combinations!',
    colorHex: '#F59E0B',
    ringHex: 0xf59e0b,
    depthZ: 0.08,
  },
  close: {
    id: 'close',
    nameAr: 'مسافة قريبة',
    nameEn: 'Inside Range',
    shortAr: 'قريب',
    shortEn: 'CLOSE',
    weaponsAr: 'أبركت، هوك قصير، وضربات الجسم',
    weaponsEn: 'Uppercuts, Tight Hooks & Body Rips',
    cueAr: 'اشتباك قريب — هوك قصير وأبركت وجسم!',
    cueEn: 'Inside Range — Tight Hooks, Uppercuts & Body!',
    voiceAr: 'مسافة قريبة! هوك وأبركت وجسم!',
    voiceEn: 'Close range! Hooks, uppercuts and body!',
    colorHex: '#EF4444',
    ringHex: 0xef4444,
    depthZ: 0.42,
  },
};

export function evaluateRangeMatch(
  range: SparringRange,
  move: Exclude<MoveId, 'idle'>
): RangeMatchQuality {
  if (range === 'long') {
    if (move === 'jab' || move === 'cross') return 'optimal';
    if (move === 'lead_hook' || move === 'rear_hook') return 'viable';
    if (
      move === 'lead_uppercut' ||
      move === 'rear_uppercut' ||
      move === 'body_left' ||
      move === 'body_right'
    ) {
      return 'out_of_reach';
    }
    return 'viable';
  }
  if (range === 'mid') {
    if (
      move === 'cross' ||
      move === 'lead_hook' ||
      move === 'rear_hook' ||
      move === 'jab' ||
      move === 'body_left'
    ) {
      return 'optimal';
    }
    return 'viable';
  }
  // close range (inside fighting)
  if (
    move === 'lead_uppercut' ||
    move === 'rear_uppercut' ||
    move === 'lead_hook' ||
    move === 'rear_hook' ||
    move === 'body_left' ||
    move === 'body_right'
  ) {
    return 'optimal';
  }
  if (move === 'jab' || move === 'cross') {
    return 'smothered';
  }
  return 'viable';
}

const SHADOW_RANGE_COMBOS: Record<
  SparringRange,
  { titleAr: string; titleEn: string; moves: Exclude<MoveId, 'idle'>[] }[]
> = {
  long: [
    { titleAr: 'مدى بعيد: جاب مزدوج وكروس', titleEn: 'Long Range: Double Jab Cross', moves: ['jab', 'jab', 'cross'] },
    { titleAr: 'مدى بعيد: 1-2 وتراجع سريع', titleEn: 'Long Range: 1-2 Step Back', moves: ['jab', 'cross', 'step_back'] },
    { titleAr: 'مدى بعيد: جاب وسحب وكروس', titleEn: 'Long Range: Jab Pull Cross', moves: ['jab', 'pull_back', 'cross'] },
    { titleAr: 'مدى بعيد: دخول بـ 1-2 وجاب خروج', titleEn: 'Long Range: Step-In 1-2 Exit', moves: ['step_in', 'jab', 'cross', 'jab'] },
  ],
  mid: [
    { titleAr: 'مدى متوسط: 1-2-3 كلاسيكي', titleEn: 'Mid Pocket: Classic 1-2-3', moves: ['jab', 'cross', 'lead_hook'] },
    { titleAr: 'مدى متوسط: انزلاق وكروس وهوك', titleEn: 'Mid Pocket: Slip Cross Hook', moves: ['slip_right', 'cross', 'lead_hook'] },
    { titleAr: 'مدى متوسط: 1-2-3-2 كامل', titleEn: 'Mid Pocket: Full 1-2-3-2', moves: ['jab', 'cross', 'lead_hook', 'cross'] },
    { titleAr: 'مدى متوسط: جاب وهوك للجسم وهوك للرأس', titleEn: 'Mid Pocket: Jab Body-Head Hook', moves: ['jab', 'body_left', 'lead_hook'] },
  ],
  close: [
    { titleAr: 'مدى قريب: هوك جسم ثم أبركت', titleEn: 'Inside: Body Hook to Uppercut', moves: ['body_left', 'rear_uppercut', 'lead_hook'] },
    { titleAr: 'مدى قريب: أبركت مزدوج وهوك', titleEn: 'Inside: Double Uppercut Hook', moves: ['lead_uppercut', 'rear_uppercut', 'lead_hook'] },
    { titleAr: 'مدى قريب: تدحرج وجسم يمين ويسار', titleEn: 'Inside: Roll & Rip Body', moves: ['roll_left', 'body_left', 'body_right', 'lead_hook'] },
    { titleAr: 'مدى قريب: أبركت وهوك خلفي ودوران', titleEn: 'Inside: Uppercut Hook Pivot', moves: ['rear_uppercut', 'lead_hook', 'pivot_left'] },
  ],
};

export function pickShadowComboForRange(range: SparringRange): {
  titleAr: string;
  titleEn: string;
  moves: Exclude<MoveId, 'idle'>[];
} {
  const pool = SHADOW_RANGE_COMBOS[range];
  return pool[Math.floor(Math.random() * pool.length)];
}

export interface SparringPaceConfig {
  id: SparringPace;
  nameAr: string;
  nameEn: string;
  windupMult: number;
  restMinMs: number;
  restMaxMs: number;
  maneuverChance: number;
  maxComboSteps: number;
}

export const SPARRING_PACE_CONFIG: Record<SparringPace, SparringPaceConfig> = {
  tactical: {
    id: 'tactical',
    nameAr: 'تقني هادئ',
    nameEn: 'Tactical',
    windupMult: 1.38,
    restMinMs: 1450,
    restMaxMs: 2400,
    maneuverChance: 0.54,
    maxComboSteps: 2,
  },
  realistic: {
    id: 'realistic',
    nameAr: 'واقعي',
    nameEn: 'Realistic',
    windupMult: 1.22,
    restMinMs: 1150,
    restMaxMs: 1950,
    maneuverChance: 0.45,
    maxComboSteps: 2,
  },
  intense: {
    id: 'intense',
    nameAr: 'ضغط عالٍ',
    nameEn: 'Intense',
    windupMult: 0.96,
    restMinMs: 780,
    restMaxMs: 1350,
    maneuverChance: 0.28,
    maxComboSteps: 3,
  },
};

export interface OpponentManeuverPlan {
  action:
    | 'circle_left'
    | 'circle_right'
    | 'pivot_left'
    | 'pivot_right'
    | 'step_back'
    | 'shell_guard'
    | 'feint';
  targetRange: SparringRange;
  durationMs: number;
  statusAr: string;
  statusEn: string;
  adaptNoteAr: string;
  adaptNoteEn: string;
}

export type OpponentTurnPlan =
  | { kind: 'maneuver'; maneuver: OpponentManeuverPlan }
  | { kind: 'exchange'; plan: PlannedExchange };

export interface OpponentStrikeStep {
  move: Exclude<MoveId, 'idle'>;
  side: 'left' | 'right';
  requiredDodge: 'slip_left' | 'slip_right' | 'roll_left' | 'pull_back';
  damage: number;
  windupMs: number;
  cueAr: string;
  cueEn: string;
  isFeint?: boolean;
}

export interface PlannedExchange {
  steps: OpponentStrikeStep[];
  targetRange: SparringRange;
  adaptNoteAr: string;
  adaptNoteEn: string;
  cornerTipAr?: string;
  cornerTipEn?: string;
}

export interface ArchetypeProfile {
  id: SparringArchetype;
  nameAr: string;
  nameEn: string;
  tagAr: string;
  tagEn: string;
  preferredRange: SparringRange;
  feintChance: number;
  comboChance: number;
  blockChance: number;
  slipCounterChance: number;
  tempoFactor: number;
  baseDamage: number;
}

export const SPARRING_ARCHETYPES: Record<SparringArchetype, ArchetypeProfile> = {
  outboxer: {
    id: 'outboxer',
    nameAr: 'الملاكم التقني',
    nameEn: 'Out-Boxer',
    tagAr: 'جابات سريعة ومسافات ذكية',
    tagEn: 'Sharp jabs & range control',
    preferredRange: 'long',
    feintChance: 0.24,
    comboChance: 0.52,
    blockChance: 0.34,
    slipCounterChance: 0.26,
    tempoFactor: 1.05,
    baseDamage: 10,
  },
  pressure: {
    id: 'pressure',
    nameAr: 'الملاكم الضاغط',
    nameEn: 'Pressure Fighter',
    tagAr: 'اقتراب مستمر وهوكات ثقيلة',
    tagEn: 'Relentless close-range hooks',
    preferredRange: 'close',
    feintChance: 0.16,
    comboChance: 0.72,
    blockChance: 0.42,
    slipCounterChance: 0.14,
    tempoFactor: 1.12,
    baseDamage: 13,
  },
  counter: {
    id: 'counter',
    nameAr: 'قناص الكاونتر',
    nameEn: 'Counter-Puncher',
    tagAr: 'خدع ذكية وعقاب فوري للثغرات',
    tagEn: 'Feints & sharp counter traps',
    preferredRange: 'mid',
    feintChance: 0.38,
    comboChance: 0.48,
    blockChance: 0.38,
    slipCounterChance: 0.36,
    tempoFactor: 0.98,
    baseDamage: 12,
  },
};

export interface SparringMemory {
  archetype: SparringArchetype;
  roundNumber: number;
  aggressionBonus: number;
  dodgeCounts: Record<'slip_left' | 'slip_right' | 'roll_left' | 'pull_back', number>;
  punchCounts: Record<string, number>;
  recentPunches: string[];
  guardDropsSeen: number;
  feintsFallen: number;
  playerCleanHits: number;
  oppCleanHits: number;
  playerBlocks: number;
  oppBlocks: number;
  playerDodges: number;
  comboHitsInWindow: number;
  consecutiveHitsOnOpp: number;
  oppGuardIntegrity: number; // 0..100
  range: SparringRange;
  rangeOptimalHits: number;
  rangeTotalStrikes: number;
  stunnedUntil: number;
  lastExchangeAt: number;
}

export function createSparringMemory(archetype: SparringArchetype): SparringMemory {
  return {
    archetype,
    roundNumber: 1,
    aggressionBonus: 0,
    dodgeCounts: { slip_left: 0, slip_right: 0, roll_left: 0, pull_back: 0 },
    punchCounts: {},
    recentPunches: [],
    guardDropsSeen: 0,
    feintsFallen: 0,
    playerCleanHits: 0,
    oppCleanHits: 0,
    playerBlocks: 0,
    oppBlocks: 0,
    playerDodges: 0,
    comboHitsInWindow: 0,
    consecutiveHitsOnOpp: 0,
    oppGuardIntegrity: 100,
    range: SPARRING_ARCHETYPES[archetype].preferredRange,
    rangeOptimalHits: 0,
    rangeTotalStrikes: 0,
    stunnedUntil: 0,
    lastExchangeAt: 0,
  };
}

export function getRangeDepthZ(range: SparringRange): number {
  return RANGE_PROFILES[range].depthZ;
}

export function getTopHabit(counts: Record<string, number>): { key: string; count: number } | null {
  let bestKey = '';
  let bestCount = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (v > bestCount) {
      bestKey = k;
      bestCount = v;
    }
  }
  return bestCount >= 3 ? { key: bestKey, count: bestCount } : null;
}

/** Calculates authentic 10-9 boxing round scoring from live telemetry */
export function computeTenPointScore(mem: SparringMemory): { player: number; opp: number } {
  const playerPoints =
    mem.playerCleanHits * 3.0 +
    mem.playerDodges * 1.4 +
    mem.playerBlocks * 0.9 -
    mem.guardDropsSeen * 0.8;
  const oppPoints = mem.oppCleanHits * 3.1 + mem.oppBlocks * 0.6 + mem.feintsFallen * 1.0;
  const diff = playerPoints - oppPoints;

  if (Math.abs(diff) < 2.2) return { player: 10, opp: 10 };
  if (diff >= 16) return { player: 10, opp: 8 };
  if (diff <= -16) return { player: 8, opp: 10 };
  return diff > 0 ? { player: 10, opp: 9 } : { player: 9, opp: 10 };
}

const STRIKE_LIBRARY: Record<
  'jab' | 'cross' | 'lead_hook' | 'rear_hook' | 'lead_uppercut' | 'rear_uppercut' | 'body_left',
  Omit<OpponentStrikeStep, 'damage' | 'windupMs' | 'isFeint'>
> = {
  jab: {
    move: 'jab',
    side: 'left',
    requiredDodge: 'slip_right',
    cueAr: 'جاب سريع — انزلق يمين أو صدّ!',
    cueEn: 'Snap Jab — Slip Right or Block!',
  },
  cross: {
    move: 'cross',
    side: 'right',
    requiredDodge: 'slip_left',
    cueAr: 'كروس مستقيم — انزلق يسار أو صدّ!',
    cueEn: 'Straight Cross — Slip Left or Block!',
  },
  lead_hook: {
    move: 'lead_hook',
    side: 'left',
    requiredDodge: 'roll_left',
    cueAr: 'هوك أمامي — تدحرج تحته!',
    cueEn: 'Lead Hook — Roll Under!',
  },
  rear_hook: {
    move: 'rear_hook',
    side: 'right',
    requiredDodge: 'roll_left',
    cueAr: 'هوك خلفي ثقيل — انخفض وتدحرج!',
    cueEn: 'Heavy Rear Hook — Roll Under!',
  },
  lead_uppercut: {
    move: 'lead_uppercut',
    side: 'left',
    requiredDodge: 'pull_back',
    cueAr: 'أبركت أمامي — اسحب للخلف!',
    cueEn: 'Lead Uppercut — Pull Back!',
  },
  rear_uppercut: {
    move: 'rear_uppercut',
    side: 'right',
    requiredDodge: 'pull_back',
    cueAr: 'أبركت خلفي — اسحب للخلف!',
    cueEn: 'Rear Uppercut — Pull Back!',
  },
  body_left: {
    move: 'body_left',
    side: 'left',
    requiredDodge: 'pull_back',
    cueAr: 'هوك للجسم — اقفل الكوعين أو تراجع!',
    cueEn: 'Body Hook — Tight Guard or Pull Back!',
  },
};

function makeStep(
  key: keyof typeof STRIKE_LIBRARY,
  baseDamage: number,
  tempoSpeed: number,
  archTempo: number,
  isFeint = false,
  speedBoost = 1.0,
  pace: SparringPace = 'realistic'
): OpponentStrikeStep {
  const meta = STRIKE_LIBRARY[key];
  const paceCfg = SPARRING_PACE_CONFIG[pace];
  const baseWindup =
    key === 'jab'
      ? 790
      : key === 'cross'
      ? 870
      : key === 'lead_hook' || key === 'rear_hook'
      ? 920
      : 890;
  const windupMs = isFeint
    ? Math.max(460, Math.round((560 * paceCfg.windupMult) / (tempoSpeed * archTempo)))
    : Math.max(580, Math.round((baseWindup * paceCfg.windupMult) / (tempoSpeed * archTempo * speedBoost)));

  return {
    ...meta,
    damage: isFeint ? 0 : Math.round(baseDamage * (key === 'jab' ? 0.72 : key === 'cross' ? 1.12 : 1.05)),
    windupMs,
    isFeint,
    cueAr: isFeint ? 'خدعة بالكتف — لا تتسرع!' : meta.cueAr,
    cueEn: isFeint ? 'Shoulder Feint — Stay Composed!' : meta.cueEn,
  };
}

/** Adaptive 0ms Exchange Planner: reads player guard & habits to plan combos, feints, and distance */
export function planAdaptiveExchange(
  mem: SparringMemory,
  guardStatus: 'high' | 'low' | 'unknown',
  tempoSpeed: number,
  pace: SparringPace = 'realistic',
  rangeLock: RangeMasteryMode = 'auto'
): PlannedExchange {
  const profile = SPARRING_ARCHETYPES[mem.archetype];
  const paceCfg = SPARRING_PACE_CONFIG[pace];
  const roundBoost = 1 + Math.min(0.18, (mem.roundNumber - 1) * 0.05 + mem.aggressionBonus);
  const topDodge = getTopHabit(mem.dodgeCounts);
  const resolveRange = (preferred: SparringRange): SparringRange =>
    rangeLock === 'auto' ? preferred : rangeLock;

  // 1. IMMEDIATE PUNISH if camera sees player's hands dropped!
  if (guardStatus === 'low') {
    mem.guardDropsSeen += 1;
    const steps: OpponentStrikeStep[] = [
      makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost * 1.08, pace),
      makeStep('cross', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost * 1.04, pace),
    ];
    return {
      steps,
      targetRange: resolveRange('close'),
      adaptNoteAr: 'الخصم رصد انخفاض حراستك ويهجم للرأس!',
      adaptNoteEn: 'AI spotted low guard — attacking head!',
      cornerTipAr: 'ارفع يديك فوراً! الخصم يستغل ذقنك المكشوف!',
      cornerTipEn: 'Hands up now! Opponent is punishing your open chin!',
    };
  }

  // 2. ADAPTIVE TRAP if player keeps slipping to the same side >= 3 times
  const feintRoll = Math.random();
  if (topDodge && feintRoll < profile.feintChance + 0.22) {
    const trapKey: keyof typeof STRIKE_LIBRARY =
      topDodge.key === 'slip_right'
        ? 'lead_hook'
        : topDodge.key === 'slip_left'
        ? 'rear_hook'
        : topDodge.key === 'roll_left'
        ? 'rear_uppercut'
        : 'cross';

    return {
      steps: [
        makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, true, roundBoost, pace),
        makeStep(trapKey, profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
      ],
      targetRange: resolveRange('mid'),
      adaptNoteAr: 'الخصم قرأ تكرار تفاديك — ينصب لك فخ خدعة!',
      adaptNoteEn: 'AI read your dodge habit — setting a feint trap!',
      cornerTipAr: 'انتبه للخدعة ولا تنزلق مبكراً!',
      cornerTipEn: 'Watch the feint — do not slip early!',
    };
  }

  // 3. PURE FEINT to test composure
  if (feintRoll < profile.feintChance) {
    return {
      steps: [makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, true, roundBoost, pace)],
      targetRange: resolveRange(mem.archetype === 'pressure' ? 'mid' : 'long'),
      adaptNoteAr: 'الخصم يختبر رد فعلك بخدعة سريعة',
      adaptNoteEn: 'Opponent probing your reaction with a feint',
    };
  }

  // 4. ARCHETYPE & RANGE-SPECIFIC REAL COMBINATIONS (respecting human pace limits)
  const comboRoll = Math.random();
  const effectiveStyle: SparringArchetype =
    rangeLock === 'close'
      ? 'pressure'
      : rangeLock === 'long'
      ? 'outboxer'
      : rangeLock === 'mid'
      ? 'counter'
      : mem.archetype;

  if (effectiveStyle === 'pressure') {
    if (comboRoll < 0.44) {
      return {
        steps: [
          makeStep('body_left', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
          makeStep('rear_hook', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
        ],
        targetRange: resolveRange('close'),
        adaptNoteAr: 'ضغط قريب: تغيير مستوى من الجسم للرأس',
        adaptNoteEn: 'Close pressure: level change body-to-head',
      };
    }
    if (comboRoll < 0.78 && paceCfg.maxComboSteps >= 3) {
      return {
        steps: [
          makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
          makeStep('cross', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
          makeStep('lead_hook', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
        ],
        targetRange: resolveRange('close'),
        adaptNoteAr: 'سلسلة ضغط ثلاثية — اثبت بحراستك وتدحرج!',
        adaptNoteEn: '3-punch pressure flurry — shell up & roll!',
      };
    }
    return {
      steps: [
        makeStep('lead_hook', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
        makeStep('rear_uppercut', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
      ],
      targetRange: resolveRange('close'),
      adaptNoteAr: 'هجوم داخلي قريب: هوك ثم أبركت',
      adaptNoteEn: 'Inside brawl: hook into uppercut',
    };
  }

  if (effectiveStyle === 'counter') {
    if (comboRoll < 0.5) {
      return {
        steps: [
          makeStep('cross', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
          makeStep('lead_hook', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
        ],
        targetRange: resolveRange('mid'),
        adaptNoteAr: 'قناص الكاونتر يباغتك بكروس ثم هوك',
        adaptNoteEn: 'Counter-puncher firing sharp 2-3 combo',
      };
    }
    return {
      steps: [
        makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
        makeStep('rear_uppercut', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
      ],
      targetRange: resolveRange('mid'),
      adaptNoteAr: 'تمهيد بالجاب ثم أبركت دقيق للذقن',
      adaptNoteEn: 'Jab setup into precision uppercut',
    };
  }

  // Out-Boxer / Long Range
  if (comboRoll < profile.comboChance) {
    return {
      steps: [
        makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
        makeStep('cross', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace),
      ],
      targetRange: resolveRange('long'),
      adaptNoteAr: 'الملاكم التقني يدير المسافة بـ 1-2 سريعة',
      adaptNoteEn: 'Out-boxer managing distance with fast 1-2',
    };
  }
  return {
    steps: [makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost, pace)],
    targetRange: resolveRange('long'),
    adaptNoteAr: 'جاب استطلاعي لقياس المسافة',
    adaptNoteEn: 'Range-finding snap jab',
  };
}

/**
 * Multi-Dimensional Human Opponent Planner:
 * Balances realistic ring footwork, defensive shell resets, retreats, pivots, feints, and calculated attacks.
 */
export function planNextOpponentTurn(
  mem: SparringMemory,
  guardStatus: 'high' | 'low' | 'unknown',
  tempoSpeed: number,
  pace: SparringPace = 'realistic',
  rangeLock: RangeMasteryMode = 'auto'
): OpponentTurnPlan {
  const paceCfg = SPARRING_PACE_CONFIG[pace];
  const archBonus =
    mem.archetype === 'outboxer' ? 0.1 : mem.archetype === 'counter' ? 0.08 : -0.08;
  const maneuverProb =
    guardStatus === 'low' ? 0.08 : Math.min(0.68, Math.max(0.18, paceCfg.maneuverChance + archBonus));

  const resolveManeuverRange = (preferred: SparringRange): SparringRange =>
    rangeLock === 'auto' ? preferred : rangeLock;

  if (Math.random() < maneuverProb) {
    // Recover opponent guard integrity when resetting / shelling up!
    mem.oppGuardIntegrity = Math.min(100, mem.oppGuardIntegrity + 14);
    const scaleDur = (base: number) => Math.max(700, Math.round((base * paceCfg.windupMult) / Math.max(0.6, tempoSpeed)));

    const roll = Math.random();
    // If opponent just got hit consecutively, prioritize retreat or high shell guard!
    if (mem.consecutiveHitsOnOpp >= 2 || roll < 0.24) {
      return {
        kind: 'maneuver',
        maneuver: {
          action: 'shell_guard',
          targetRange: resolveManeuverRange(mem.archetype === 'pressure' ? 'close' : 'mid'),
          durationMs: scaleDur(1100),
          statusAr: 'الخصم يغلق الصدّة العالية — اضرب الجسم لكسر دفاعه!',
          statusEn: 'Opponent shelled up high — rip body shots to crack guard!',
          adaptNoteAr: 'الخصم يحتمي بصدّة عالية ويبحث عن ثغرة للرد',
          adaptNoteEn: 'Opponent covering up in high shell guard',
        },
      };
    }

    if (roll < 0.44) {
      return {
        kind: 'maneuver',
        maneuver: {
          action: 'step_back',
          targetRange: resolveManeuverRange('long'),
          durationMs: scaleDur(1000),
          statusAr: 'الخصم يتراجع للخلف لإعادة ضبط المسافة — لاحقه بالجاب!',
          statusEn: 'Opponent steps back to reset range — pursue with jab!',
          adaptNoteAr: 'تراجع تكتيكي لقياس المسافة وتجنّب الاشتباك القريب',
          adaptNoteEn: 'Tactical step-back to reset boxing distance',
        },
      };
    }

    if (roll < 0.64) {
      const dir = Math.random() < 0.5 ? 'circle_left' : 'circle_right';
      return {
        kind: 'maneuver',
        maneuver: {
          action: dir,
          targetRange: resolveManeuverRange(mem.archetype === 'outboxer' ? 'long' : 'mid'),
          durationMs: scaleDur(1050),
          statusAr:
            dir === 'circle_left'
              ? 'الخصم يتحرك جانبياً لليسار — اقطع عليه الحلبة!'
              : 'الخصم يتحرك جانبياً لليمين — أعد ضبط زاويتك!',
          statusEn:
            dir === 'circle_left'
              ? 'Opponent circling left — cut off the ring!'
              : 'Opponent circling right — track his angle!',
          adaptNoteAr: 'حركة قدمين جانبية لتغيير زاوية الهجوم',
          adaptNoteEn: 'Lateral ring footwork to create new angles',
        },
      };
    }

    if (roll < 0.84) {
      const dir = Math.random() < 0.5 ? 'pivot_left' : 'pivot_right';
      return {
        kind: 'maneuver',
        maneuver: {
          action: dir,
          targetRange: resolveManeuverRange('mid'),
          durationMs: scaleDur(980),
          statusAr: 'الخصم يدور حولك (Pivot) لفتح زاوية جديدة!',
          statusEn: 'Opponent pivots off centerline to steal an angle!',
          adaptNoteAr: 'دوران قدم سريع (Pivot) للخروج من خط ضرباتك',
          adaptNoteEn: 'Lead-foot pivot off your centerline',
        },
      };
    }

    return {
      kind: 'maneuver',
      maneuver: {
        action: 'feint',
        targetRange: resolveManeuverRange('mid'),
        durationMs: scaleDur(820),
        statusAr: 'الخصم يموّه بالكتف ويراقب حراستك — حافظ على هدوئك!',
        statusEn: 'Opponent feints & reads your guard — stay composed!',
        adaptNoteAr: 'تمويه استطلاعي لاختبار سرعة رد فعلك',
        adaptNoteEn: 'Probing shoulder feint to test your reaction',
      },
    };
  }

  return {
    kind: 'exchange',
    plan: planAdaptiveExchange(mem, guardStatus, tempoSpeed, pace, rangeLock),
  };
}

export interface PlayerInitiativeResult {
  outcome: 'clean_hit' | 'counter_hit' | 'stun_hit' | 'opp_blocked' | 'opp_slipped_counter';
  damage: number;
  points: number;
  visualAction: SparringVisualAction;
  comboChain: number;
  rangeQuality: RangeMatchQuality;
  statusAr: string;
  statusEn: string;
  flashAr: string;
  flashEn: string;
  adaptNoteAr?: string;
  adaptNoteEn?: string;
}

/** Evaluates ANY player punch thrown with full offensive initiative (not locked to counter window!) */
export function evaluatePlayerInitiativeStrike(
  mem: SparringMemory,
  move: Exclude<MoveId, 'idle'>,
  currentPhase:
    | 'guard'
    | 'shell_guard'
    | 'footwork'
    | 'telegraph'
    | 'feint'
    | 'counter_window'
    | 'stunned'
    | 'opp_block'
    | 'opp_evade',
  nowMs: number
): PlayerInitiativeResult {
  const profile = SPARRING_ARCHETYPES[mem.archetype];
  mem.punchCounts[move] = (mem.punchCounts[move] ?? 0) + 1;
  mem.recentPunches = [...mem.recentPunches.slice(-4), move];

  const rangeQuality = evaluateRangeMatch(mem.range, move);
  mem.rangeTotalStrikes += 1;
  if (rangeQuality === 'optimal') {
    mem.rangeOptimalHits += 1;
  }

  const isBodyShot = move === 'body_left' || move === 'body_right';
  const isPower =
    move === 'cross' ||
    move === 'lead_hook' ||
    move === 'rear_hook' ||
    move === 'rear_uppercut' ||
    move === 'lead_uppercut';
  const rawBaseDmg = move === 'jab' ? 7 : isBodyShot ? 10 : isPower ? 12 : 8;
  const baseDmg = rangeQuality === 'optimal' ? Math.round(rawBaseDmg * 1.2) : rawBaseDmg;

  // Check if player spammed the exact same move 3 times in a row
  const lastThree = mem.recentPunches.slice(-3);
  const isPredictableSpam = lastThree.length === 3 && lastThree.every((m) => m === move);

  // 0. TACTICAL RANGE DISCIPLINE: Out-of-reach short punches at Long Range, or smothered straight punches jammed Close!
  if (
    rangeQuality === 'out_of_reach' &&
    currentPhase !== 'stunned' &&
    Math.random() < 0.72
  ) {
    mem.consecutiveHitsOnOpp = 0;
    return {
      outcome: 'opp_slipped_counter',
      damage: 0,
      points: 0,
      visualAction: 'step_back',
      comboChain: 0,
      rangeQuality,
      statusAr: 'خارج المدى! المسافة بعيدة — افتح بالجاب والكروس (1-2)!',
      statusEn: 'Out of reach! Long range — lead with Jab/Cross (1-2)!',
      flashAr: 'خارج المدى! استعمل 1-2',
      flashEn: 'Out of Reach! Use 1-2',
      adaptNoteAr: 'المسافة بعيدة للكمات القصيرة — ادخل بالجاب أولاً',
      adaptNoteEn: 'Too far for short shots — close distance with the jab',
    };
  }

  if (
    rangeQuality === 'smothered' &&
    currentPhase !== 'stunned' &&
    currentPhase !== 'counter_window' &&
    Math.random() < 0.65
  ) {
    mem.oppBlocks += 1;
    const chip = 2;
    return {
      outcome: 'opp_blocked',
      damage: chip,
      points: 4,
      visualAction: 'shell_guard',
      comboChain: mem.consecutiveHitsOnOpp,
      rangeQuality,
      statusAr: 'لكمة مستقيمة مكتومة عن قرب! استخدم الهوك والأبركت والجسم!',
      statusEn: 'Straight punch smothered inside! Rip hooks, uppercuts & body!',
      flashAr: 'قريب جداً! اضرب هوك/أبركت',
      flashEn: 'Smothered! Use Hooks/Uppercuts',
      adaptNoteAr: 'المسافة القريبة تخنق اللكمات الطويلة — بدّل للأبركت والهوك',
      adaptNoteEn: 'Inside range jams long straights — switch to hooks/uppercuts',
    };
  }

  // 1. Opponent is STUNNED -> clean follow-up combo, then opponent recovers guard after 3 hits!
  if (currentPhase === 'stunned' || nowMs < mem.stunnedUntil) {
    mem.playerCleanHits += 1;
    mem.consecutiveHitsOnOpp += 1;
    mem.comboHitsInWindow += 1;
    const dmg = Math.round(baseDmg * 1.35);
    const chain = mem.consecutiveHitsOnOpp;
    if (mem.comboHitsInWindow >= 3) {
      mem.stunnedUntil = 0;
      mem.comboHitsInWindow = 0;
      mem.consecutiveHitsOnOpp = 0;
      mem.oppGuardIntegrity = 85;
    }
    return {
      outcome: 'clean_hit',
      damage: dmg,
      points: dmg * 3,
      visualAction: 'hit_react',
      comboChain: chain,
      rangeQuality,
      statusAr: `الخصم مترنّح! سلسلة هجوم ×${chain} (-${dmg})`,
      statusEn: `Opponent rocked! Combo x${chain} (-${dmg})`,
      flashAr: `كومبو قوي ×${chain}! -${dmg}`,
      flashEn: `Power Combo x${chain}! -${dmg}`,
    };
  }

  // 2. COUNTER WINDOW -> allows 2-3 punch counter combinations!
  if (currentPhase === 'counter_window') {
    mem.playerCleanHits += 1;
    mem.comboHitsInWindow += 1;
    mem.consecutiveHitsOnOpp += 1;
    mem.oppGuardIntegrity = Math.max(0, mem.oppGuardIntegrity - 22);
    const dmg = Math.round(baseDmg * 1.25);

    if (mem.consecutiveHitsOnOpp >= 3) {
      mem.stunnedUntil = nowMs + 2200;
      return {
        outcome: 'stun_hit',
        damage: dmg + 4,
        points: (dmg + 4) * 3,
        visualAction: 'stunned',
        comboChain: mem.consecutiveHitsOnOpp,
        rangeQuality,
        statusAr: 'الخصم يترنّح! واصل الضغط بكومبو متواصل!',
        statusEn: 'OPPONENT ROCKED! Pour on the combination!',
        flashAr: 'ترنّح الخصم! اضغط الآن!',
        flashEn: 'OPPONENT STUNNED! FINISH!',
      };
    }

    return {
      outcome: 'counter_hit',
      damage: dmg,
      points: dmg * 2.5,
      visualAction: 'hit_react',
      comboChain: mem.consecutiveHitsOnOpp,
      rangeQuality,
      statusAr: `كاونتر نظيف ×${mem.comboHitsInWindow}! تابع بلكمة أخرى!`,
      statusEn: `Clean Counter x${mem.comboHitsInWindow}! Follow up!`,
      flashAr:
        rangeQuality === 'optimal'
          ? `مدى مثالي! كاونتر ×${mem.comboHitsInWindow} (-${dmg})`
          : `كاونتر ×${mem.comboHitsInWindow}! -${dmg}`,
      flashEn:
        rangeQuality === 'optimal'
          ? `Optimal Range! Counter x${mem.comboHitsInWindow} (-${dmg})`
          : `Counter x${mem.comboHitsInWindow}! -${dmg}`,
    };
  }

  // 3. INTERCEPTING OPPONENT MID-TELEGRAPH OR FEINT -> sharp check punch!
  if (currentPhase === 'telegraph' || currentPhase === 'feint') {
    if (move === 'jab' || Math.random() < 0.62) {
      mem.playerCleanHits += 1;
      mem.consecutiveHitsOnOpp += 1;
      const dmg = Math.round(baseDmg * 1.15);
      return {
        outcome: 'counter_hit',
        damage: dmg,
        points: dmg * 2.5,
        visualAction: 'hit_react',
        comboChain: mem.consecutiveHitsOnOpp,
        rangeQuality,
        statusAr: 'أوقفت هجومه بضربة استباقية رائعة!',
        statusEn: 'Sharp intercept stopped his attack cold!',
        flashAr: `إيقاف استباقي! -${dmg}`,
        flashEn: `Intercept Hit! -${dmg}`,
      };
    }
  }

  // 4. FREE INITIATIVE AGAINST GUARD / SHELL / FOOTWORK -> AI dynamically slips, rolls, steps back, blocks, or gets cracked!
  const roll = Math.random();
  const shellHeadBoost = currentPhase === 'shell_guard' && !isBodyShot ? 0.32 : 0;
  const shellBodyBonus = currentPhase === 'shell_guard' && isBodyShot ? -0.28 : 0;
  const footworkEvadeBoost = currentPhase === 'footwork' ? 0.14 : 0;

  const effectiveSlipChance = Math.max(
    0.05,
    profile.slipCounterChance +
      footworkEvadeBoost +
      (isPredictableSpam ? 0.34 : 0) -
      (move === 'jab' ? 0.1 : 0) -
      (isBodyShot ? 0.12 : 0)
  );
  const effectiveBlockChance = Math.max(
    0.06,
    profile.blockChance * (mem.oppGuardIntegrity / 100) +
      shellHeadBoost +
      shellBodyBonus +
      (isPredictableSpam ? 0.18 : 0)
  );

  if (roll < effectiveSlipChance) {
    mem.consecutiveHitsOnOpp = 0;
    const evadeVisual: SparringVisualAction =
      move === 'lead_hook' || move === 'rear_hook'
        ? 'roll_left'
        : move === 'jab'
        ? 'slip_right'
        : move === 'cross'
        ? 'slip_left'
        : 'step_back';
    const evadeAr =
      evadeVisual === 'roll_left'
        ? 'الخصم تدحرج تحت الهوك ببراعة!'
        : evadeVisual === 'step_back'
        ? 'الخصم تراجع للخلف وأفشل لكمتك!'
        : 'الخصم انزلق وتفادى ضربتك بالرأس!';
    const evadeEn =
      evadeVisual === 'roll_left'
        ? 'Opponent rolled right under your hook!'
        : evadeVisual === 'step_back'
        ? 'Opponent stepped back out of range!'
        : 'Opponent slipped your head shot cleanly!';
    return {
      outcome: 'opp_slipped_counter',
      damage: 0,
      points: 0,
      visualAction: evadeVisual,
      comboChain: 0,
      rangeQuality,
      statusAr: isPredictableSpam ? 'الخصم قرأ تكرارك وتفادى ضربتك — نوّع!' : evadeAr,
      statusEn: isPredictableSpam ? 'AI read your repeated punch & evaded — mix it up!' : evadeEn,
      flashAr:
        evadeVisual === 'step_back'
          ? 'تراجع الخصم!'
          : evadeVisual === 'roll_left'
          ? 'تدحرج الخصم!'
          : 'تفاداك الخصم!',
      flashEn:
        evadeVisual === 'step_back'
          ? 'Opponent Stepped Back!'
          : evadeVisual === 'roll_left'
          ? 'Opponent Rolled!'
          : 'Opponent Slipped!',
      adaptNoteAr: isPredictableSpam
        ? 'الخصم كشف تكرار نفس اللكمة — نوّع هجومك!'
        : 'الخصم يفعّل الدفاع وحركة الرأس ضد هجومك',
      adaptNoteEn: isPredictableSpam
        ? 'AI read your repeated punch — mix up angles!'
        : 'AI using active head movement & footwork defense',
    };
  }

  if (roll < effectiveSlipChance + effectiveBlockChance) {
    mem.oppBlocks += 1;
    mem.oppGuardIntegrity = Math.max(20, mem.oppGuardIntegrity - (isBodyShot ? 28 : 14));
    const chip = Math.max(2, Math.round(baseDmg * 0.22));
    return {
      outcome: 'opp_blocked',
      damage: chip,
      points: 5,
      visualAction: 'block',
      comboChain: mem.consecutiveHitsOnOpp,
      rangeQuality,
      statusAr: 'صدّ الخصم بقفازيه — غيّر المستوى للجسم أو واصل الكومبو!',
      statusEn: 'Blocked on his gloves — switch to body or double up!',
      flashAr: 'صدّ الخصم — غيّر للجسم!',
      flashEn: 'Guard Blocked — Go Body!',
    };
  }

  // Clean opening lead hit!
  mem.playerCleanHits += 1;
  mem.consecutiveHitsOnOpp += 1;
  mem.oppGuardIntegrity = Math.max(15, mem.oppGuardIntegrity - 20);

  if (mem.consecutiveHitsOnOpp >= 4) {
    mem.stunnedUntil = nowMs + 2100;
    return {
      outcome: 'stun_hit',
      damage: baseDmg + 3,
      points: (baseDmg + 3) * 2.5,
      visualAction: 'stunned',
      comboChain: mem.consecutiveHitsOnOpp,
      rangeQuality,
      statusAr: 'كومبو نظيف هزّ الخصم! افتح هجومك الآن!',
      statusEn: 'Clean combo rattled opponent! Press the attack!',
      flashAr: `هزّيت الخصم! ×${mem.consecutiveHitsOnOpp}`,
      flashEn: `Opponent Rocked! x${mem.consecutiveHitsOnOpp}`,
    };
  }

  return {
    outcome: 'clean_hit',
    damage: baseDmg,
    points: baseDmg * 2,
    visualAction: 'hit_react',
    comboChain: mem.consecutiveHitsOnOpp,
    rangeQuality,
    statusAr:
      rangeQuality === 'optimal'
        ? `سلاح مثالي للمسافة (${RANGE_PROFILES[mem.range].shortAr})! إصابة نظيفة (-${baseDmg})`
        : `مبادرة هجومية ناجحة! اخترقت دفاعه (-${baseDmg})`,
    statusEn:
      rangeQuality === 'optimal'
        ? `Optimal ${RANGE_PROFILES[mem.range].shortEn} weapon! Clean hit (-${baseDmg})`
        : `Clean lead initiative landed (-${baseDmg})!`,
    flashAr:
      rangeQuality === 'optimal'
        ? `مدى مثالي! -${baseDmg}`
        : `إصابة نظيفة! -${baseDmg}`,
    flashEn:
      rangeQuality === 'optimal'
        ? `Optimal Range! -${baseDmg}`
        : `Clean Lead Hit! -${baseDmg}`,
  };
}
