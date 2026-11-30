import type {
  MoveId,
  SparringArchetype,
  SparringRange,
  SparringVisualAction,
} from '../types/boxing';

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
    stunnedUntil: 0,
    lastExchangeAt: 0,
  };
}

export function getRangeDepthZ(range: SparringRange): number {
  if (range === 'close') return 0.36;
  if (range === 'long') return -0.26;
  return 0.08;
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
  speedBoost = 1.0
): OpponentStrikeStep {
  const meta = STRIKE_LIBRARY[key];
  const baseWindup =
    key === 'jab'
      ? 720
      : key === 'cross'
      ? 800
      : key === 'lead_hook' || key === 'rear_hook'
      ? 860
      : 830;
  const windupMs = isFeint
    ? Math.max(380, Math.round(520 / (tempoSpeed * archTempo)))
    : Math.max(520, Math.round(baseWindup / (tempoSpeed * archTempo * speedBoost)));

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
  tempoSpeed: number
): PlannedExchange {
  const profile = SPARRING_ARCHETYPES[mem.archetype];
  const roundBoost = 1 + Math.min(0.24, (mem.roundNumber - 1) * 0.06 + mem.aggressionBonus);
  const topDodge = getTopHabit(mem.dodgeCounts);

  // 1. IMMEDIATE PUNISH if camera sees player's hands dropped!
  if (guardStatus === 'low') {
    mem.guardDropsSeen += 1;
    const steps: OpponentStrikeStep[] = [
      makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost * 1.12),
      makeStep('cross', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost * 1.08),
    ];
    return {
      steps,
      targetRange: 'close',
      adaptNoteAr: 'الخصم رصد انخفاض حراستك ويهجم للرأس!',
      adaptNoteEn: 'AI spotted low guard — attacking head!',
      cornerTipAr: 'ارفع يديك فوراً! الخصم يستغل ذقنك المكشوف!',
      cornerTipEn: 'Hands up now! Opponent is punishing your open chin!',
    };
  }

  // 2. ADAPTIVE TRAP if player keeps slipping to the same side >= 3 times
  const feintRoll = Math.random();
  if (topDodge && feintRoll < profile.feintChance + 0.25) {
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
        makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, true, roundBoost),
        makeStep(trapKey, profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost * 1.05),
      ],
      targetRange: 'mid',
      adaptNoteAr: `الخصم قرأ تكرار تفاديك — ينصب لك فخ خدعة!`,
      adaptNoteEn: `AI read your dodge habit — setting a feint trap!`,
      cornerTipAr: 'انتبه للخدعة ولا تنزلق مبكراً!',
      cornerTipEn: 'Watch the feint — do not slip early!',
    };
  }

  // 3. PURE FEINT to test composure
  if (feintRoll < profile.feintChance) {
    return {
      steps: [makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, true, roundBoost)],
      targetRange: mem.archetype === 'pressure' ? 'mid' : 'long',
      adaptNoteAr: 'الخصم يختبر رد فعلك بخدعة سريعة',
      adaptNoteEn: 'Opponent probing your reaction with a feint',
    };
  }

  // 4. ARCHETYPE-SPECIFIC REAL COMBINATIONS
  const comboRoll = Math.random();
  if (mem.archetype === 'pressure') {
    if (comboRoll < 0.42) {
      return {
        steps: [
          makeStep('body_left', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
          makeStep('rear_hook', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
        ],
        targetRange: 'close',
        adaptNoteAr: 'ضغط قريب: تغيير مستوى من الجسم للرأس',
        adaptNoteEn: 'Close pressure: level change body-to-head',
      };
    }
    if (comboRoll < 0.78) {
      return {
        steps: [
          makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
          makeStep('cross', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
          makeStep('lead_hook', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
        ],
        targetRange: 'close',
        adaptNoteAr: 'سلسلة ضغط ثلاثية — اثبت بحراستك وتدحرج!',
        adaptNoteEn: '3-punch pressure flurry — shell up & roll!',
      };
    }
    return {
      steps: [
        makeStep('lead_hook', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
        makeStep('rear_uppercut', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
      ],
      targetRange: 'close',
      adaptNoteAr: 'هجوم داخلي قريب: هوك ثم أبركت',
      adaptNoteEn: 'Inside brawl: hook into uppercut',
    };
  }

  if (mem.archetype === 'counter') {
    if (comboRoll < 0.5) {
      return {
        steps: [
          makeStep('cross', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost * 1.06),
          makeStep('lead_hook', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
        ],
        targetRange: 'mid',
        adaptNoteAr: 'قناص الكاونتر يباغتك بكروس ثم هوك',
        adaptNoteEn: 'Counter-puncher firing sharp 2-3 combo',
      };
    }
    return {
      steps: [
        makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
        makeStep('rear_uppercut', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
      ],
      targetRange: 'mid',
      adaptNoteAr: 'تمهيد بالجاب ثم أبركت دقيق للذقن',
      adaptNoteEn: 'Jab setup into precision uppercut',
    };
  }

  // Out-Boxer
  if (comboRoll < profile.comboChance) {
    return {
      steps: [
        makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost * 1.08),
        makeStep('cross', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost),
      ],
      targetRange: 'long',
      adaptNoteAr: 'الملاكم التقني يدير المسافة بـ 1-2 سريعة',
      adaptNoteEn: 'Out-boxer managing distance with fast 1-2',
    };
  }
  return {
    steps: [makeStep('jab', profile.baseDamage, tempoSpeed, profile.tempoFactor, false, roundBoost * 1.1)],
    targetRange: 'long',
    adaptNoteAr: 'جاب استطلاعي لقياس المسافة',
    adaptNoteEn: 'Range-finding snap jab',
  };
}

export interface PlayerInitiativeResult {
  outcome: 'clean_hit' | 'counter_hit' | 'stun_hit' | 'opp_blocked' | 'opp_slipped_counter';
  damage: number;
  points: number;
  visualAction: SparringVisualAction;
  comboChain: number;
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
  currentPhase: 'guard' | 'telegraph' | 'feint' | 'counter_window' | 'stunned' | 'opp_block',
  nowMs: number
): PlayerInitiativeResult {
  const profile = SPARRING_ARCHETYPES[mem.archetype];
  mem.punchCounts[move] = (mem.punchCounts[move] ?? 0) + 1;
  mem.recentPunches = [...mem.recentPunches.slice(-4), move];

  const isPower =
    move === 'cross' ||
    move === 'lead_hook' ||
    move === 'rear_hook' ||
    move === 'rear_uppercut' ||
    move === 'lead_uppercut';
  const baseDmg = move === 'jab' ? 7 : move === 'body_left' || move === 'body_right' ? 9 : isPower ? 12 : 8;

  // Check if player spammed the exact same move 3 times in a row
  const lastThree = mem.recentPunches.slice(-3);
  const isPredictableSpam = lastThree.length === 3 && lastThree.every((m) => m === move);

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
      statusAr: `كاونتر نظيف ×${mem.comboHitsInWindow}! تابع بلكمة أخرى!`,
      statusEn: `Clean Counter x${mem.comboHitsInWindow}! Follow up!`,
      flashAr: `كاونتر ×${mem.comboHitsInWindow}! -${dmg}`,
      flashEn: `Counter x${mem.comboHitsInWindow}! -${dmg}`,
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
        statusAr: 'أوقفت هجومه بضربة استباقية رائعة!',
        statusEn: 'Sharp intercept stopped his attack cold!',
        flashAr: `إيقاف استباقي! -${dmg}`,
        flashEn: `Intercept Hit! -${dmg}`,
      };
    }
  }

  // 4. FREE INITIATIVE AGAINST GUARD -> AI dynamically reads, blocks, slips, or gets cracked!
  const roll = Math.random();
  const effectiveSlipChance =
    profile.slipCounterChance + (isPredictableSpam ? 0.34 : 0) - (move === 'jab' ? 0.12 : 0);
  const effectiveBlockChance =
    profile.blockChance * (mem.oppGuardIntegrity / 100) + (isPredictableSpam ? 0.2 : 0);

  if (roll < effectiveSlipChance) {
    mem.consecutiveHitsOnOpp = 0;
    return {
      outcome: 'opp_slipped_counter',
      damage: 0,
      points: 0,
      visualAction: 'feint',
      comboChain: 0,
      statusAr: isPredictableSpam
        ? 'الخصم قرأ تكرارك وتفادى ضربتك — احذر الكاونتر!'
        : 'الخصم انزلق تحت ضربتك ويجهّز رداً سريعاً!',
      statusEn: isPredictableSpam
        ? 'AI read your repeated punch & slipped — watch the counter!'
        : 'Opponent slipped your shot — counter incoming!',
      flashAr: 'تفاداك الخصم! استعد للرد!',
      flashEn: 'Opponent Slipped! Watch Counter!',
      adaptNoteAr: isPredictableSpam
        ? 'الخصم كشف تكرار نفس اللكمة — نوّع هجومك!'
        : 'الخصم يرد بكاونتر بعد تفادي هجومك',
      adaptNoteEn: isPredictableSpam
        ? 'AI read your repeated punch — mix up angles!'
        : 'AI firing counter after slipping your lead',
    };
  }

  if (roll < effectiveSlipChance + effectiveBlockChance) {
    mem.oppBlocks += 1;
    mem.oppGuardIntegrity = Math.max(25, mem.oppGuardIntegrity - (move === 'body_left' || move === 'body_right' ? 24 : 15));
    const chip = Math.max(2, Math.round(baseDmg * 0.25));
    return {
      outcome: 'opp_blocked',
      damage: chip,
      points: 5,
      visualAction: 'block',
      comboChain: mem.consecutiveHitsOnOpp,
      statusAr: 'صدّ الخصم بقفازيه — غيّر المستوى للجسم أو واصل الكومبو!',
      statusEn: 'Blocked on his gloves — switch to body or double up!',
      flashAr: 'صدّ الخصم — واصل الضغط!',
      flashEn: 'Guard Blocked — Mix Levels!',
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
    statusAr: `مبادرة هجومية ناجحة! اخترقت دفاعه (-${baseDmg})`,
    statusEn: `Clean lead initiative landed (-${baseDmg})!`,
    flashAr: `إصابة نظيفة! -${baseDmg}`,
    flashEn: `Clean Lead Hit! -${baseDmg}`,
  };
}
