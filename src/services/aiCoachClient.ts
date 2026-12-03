import type {
  AiSessionAnalysis,
  CampRoundSpec,
  SessionRecord,
  SparringArchetype,
  SparringCornerAdvice,
  Stance,
  StructuredCamp,
} from '../types/boxing';

function isStandaloneOfflineEnv(): boolean {
  if (typeof window === 'undefined') return false;
  if (!navigator.onLine) return true;
  const proto = window.location.protocol;
  return proto === 'capacitor:' || proto === 'file:' || proto === 'ionic:';
}

export interface CornerCoachPayload {
  roundNumber: number;
  archetype: SparringArchetype;
  playerHits: number;
  oppHits: number;
  blocks: number;
  dodges: number;
  guardDrops: number;
  playerRoundScore: number;
  oppRoundScore: number;
  topDodgeHabit: string;
  topPunchHabit: string;
  feintsFallen: number;
}

function buildOfflineCornerAdvice(payload: CornerCoachPayload): SparringCornerAdvice {
  if (payload.guardDrops >= 2) {
    return {
      source: 'offline_local',
      roundCompleted: payload.roundNumber,
      adviceAr: `في الجولة ${payload.roundNumber} انخفضت حراستك ${payload.guardDrops} مرات واستغلها الخصم. أبقِ يديك عند خدّيك فور كل لكمة.`,
      adviceEn: `In Round ${payload.roundNumber} your guard dropped ${payload.guardDrops} times and he punished it. Snap both hands straight back to your cheeks.`,
      drillFocusAr: 'حراسة عالية بعد كل لكمة',
      drillFocusEn: 'High guard snap after every punch',
      aiAdjustmentAr: 'الخصم سيكثّف الهجوم السريع للرأس',
      aiAdjustmentEn: 'Opponent will test your high guard early',
      nextAggressionDelta: 0.12,
    };
  }
  if (payload.feintsFallen >= 2) {
    return {
      source: 'offline_local',
      roundCompleted: payload.roundNumber,
      adviceAr: 'تفاعلت مع خدع الخصم مبكراً. راقب كتفه جيداً ولا تنزلق إلا عند اندفاع الذراع فعلياً.',
      adviceEn: 'You bit on his feints early. Read his lead shoulder and commit to the slip only when the punch truly fires.',
      drillFocusAr: 'هدوء أعصاب وقراءة الخدع',
      drillFocusEn: 'Stay composed against shoulder feints',
      aiAdjustmentAr: 'الخصم سيخلط بين الخدع والضربات الحقيقية',
      aiAdjustmentEn: 'Opponent mixing feints into real combos',
      nextAggressionDelta: 0.08,
    };
  }
  if (payload.playerRoundScore > payload.oppRoundScore) {
    return {
      source: 'offline_local',
      roundCompleted: payload.roundNumber,
      adviceAr: `أخذت الجولة ${payload.roundNumber} (${payload.playerRoundScore}-${payload.oppRoundScore}) بفضل مبادرتك النظيفة! نوّع بين الجسم والرأس في الجولة القادمة.`,
      adviceEn: `You took Round ${payload.roundNumber} (${payload.playerRoundScore}-${payload.oppRoundScore}) with clean initiative! Mix body-to-head combos next round.`,
      drillFocusAr: 'تغيير المستوى: جسم ثم رأس',
      drillFocusEn: 'Level changes: body to head',
      aiAdjustmentAr: 'الخصم سيرفع وتيرة الضغط ليعوّض النتيجة',
      aiAdjustmentEn: 'Opponent raising pressure to reclaim momentum',
      nextAggressionDelta: 0.14,
    };
  }
  return {
    source: 'offline_local',
    roundCompleted: payload.roundNumber,
    adviceAr: `الجولة ${payload.roundNumber} كانت متقاربة. بادر بالجاب المزدوج أولاً ولا تنتظر الخصم يفرض إيقاعه عليك.`,
    adviceEn: `Round ${payload.roundNumber} was tight. Take initiative with a sharp double jab instead of letting him set the pace.`,
    drillFocusAr: 'المبادرة بالجاب ثم كروس سريع',
    drillFocusEn: 'Take initiative with sharp 1-1-2',
    aiAdjustmentAr: 'الخصم يراقب إيقاعك ويستعد للكاونتر',
    aiAdjustmentEn: 'Opponent reading rhythm for counters',
    nextAggressionDelta: 0.06,
  };
}

export async function requestCornerCoachAdvice(
  payload: CornerCoachPayload
): Promise<{ advice: SparringCornerAdvice; error?: string }> {
  if (isStandaloneOfflineEnv()) {
    return { advice: buildOfflineCornerAdvice(payload) };
  }

  try {
    const res = await fetch('/api/ai/corner-coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        advice: buildOfflineCornerAdvice(payload),
        error: errBody.message || `Server error (${res.status})`,
      };
    }

    const json = await res.json();
    const d = json.data;
    return {
      advice: {
        source: 'gemini',
        roundCompleted: payload.roundNumber,
        adviceAr: d.adviceAr,
        adviceEn: d.adviceEn,
        drillFocusAr: d.drillFocusAr,
        drillFocusEn: d.drillFocusEn,
        aiAdjustmentAr: d.aiAdjustmentAr,
        aiAdjustmentEn: d.aiAdjustmentEn,
        nextAggressionDelta: Number(d.nextAggressionDelta) || 0.08,
      },
    };
  } catch {
    return { advice: buildOfflineCornerAdvice(payload) };
  }
}

function buildOfflineSessionAnalysis(record: SessionRecord): AiSessionAnalysis {
  const spm = Math.round((record.strikes / Math.max(15, record.durationSec)) * 60);
  const pb = record.punchBreakdown;
  const lowAngles = pb && record.strikes >= 10 && pb.hook + pb.uppercut < record.strikes * 0.18;

  return {
    source: 'offline_local',
    headlineAr:
      record.accuracy >= 80
        ? 'أداء منضبط ودفاع متماسك'
        : 'مجهود هجومي جيد مع فرصة لرفع الدقة الدفاعية',
    headlineEn:
      record.accuracy >= 80
        ? 'Composed Output & Sharp Defense'
        : 'Strong Effort — Sharpen Defensive Timing',
    strengthAr: `وتيرتك بلغت ${spm} لكمة/دقيقة بدقة دفاع ${record.accuracy}% وإجمالي ${record.strikes} لكمة.`,
    strengthEn: `You sustained ${spm} strikes/min with ${record.accuracy}% defensive accuracy across ${record.strikes} strikes.`,
    fixAr:
      (record.guardDrops ?? 0) >= 2
        ? `لوحظ انخفاض الحراسة ${record.guardDrops} مرات — أعد يدك للخد فور انتهاء اللكمة.`
        : lowAngles
        ? 'اعتمدت على المستقيمات أكثر؛ أدخل الهوك والأبركت لكسر الحراسة.'
        : 'حاول ربط التفادي مباشرة بلكمتين مضادتين بدلاً من لكمة واحدة.',
    fixEn:
      (record.guardDrops ?? 0) >= 2
        ? `Guard dropped ${record.guardDrops} times — snap your hands back to your chin immediately.`
        : lowAngles
        ? 'Heavy straight-punch ratio — mix in hooks and uppercuts to break high guards.'
        : 'Chain every defensive slip into a crisp 2-punch counter instead of single shots.',
    nextDrillAr: 'جولتان كاونتر + جولة اسبارنج ضد قناص الكاونتر',
    nextDrillEn: '2 rounds Counter Drill + 1 round vs Counter-Puncher AI',
  };
}

export async function requestAiSessionAnalysis(
  record: SessionRecord,
  recentAvgStrikes: number
): Promise<{ analysis: AiSessionAnalysis | null; error?: string }> {
  if (isStandaloneOfflineEnv()) {
    return { analysis: buildOfflineSessionAnalysis(record) };
  }

  try {
    const res = await fetch('/api/ai/session-analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: record.mode,
        durationSec: record.durationSec,
        strikes: record.strikes,
        dodges: record.dodges,
        hitsTaken: record.hitsTaken,
        accuracy: record.accuracy,
        guardDrops: record.guardDrops ?? 0,
        bestReactionMs: record.bestReactionMs,
        caloriesKcal: record.caloriesKcal ?? 0,
        punchBreakdown: record.punchBreakdown ?? {},
        recentAvgStrikes,
      }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        analysis: null,
        error: errBody.message || `AI request failed (${res.status})`,
      };
    }

    const json = await res.json();
    return {
      analysis: {
        source: 'gemini',
        ...json.data,
      },
    };
  } catch {
    return { analysis: buildOfflineSessionAnalysis(record) };
  }
}

function buildOfflineGeneratedWorkout(
  goalPrompt: string,
  minutes: number,
  level: 'beginner' | 'intermediate' | 'pro'
): StructuredCamp {
  const lower = goalPrompt.toLowerCase();
  const wantsDefense = /دفاع|هوك|تفادي|راس|رأس|defense|hook|slip|head|guard/.test(lower);
  const wantsSparring = /اسبارنج|خصم|منافس|قتال|sparring|fight|counter|كاونتر/.test(lower);
  const wantsBurn = /حرق|لياقة|دهون|تعب|نفس|burn|cardio|fat|stamina|hiit/.test(lower);
  const wantsTiming = /توقيت|حبل|سرعة|بندول|إيقاع|ايقاع|timing|rope|speed|rhythm/.test(lower);

  const roundCount = Math.max(3, Math.min(6, Math.round(minutes / 3.5)));
  const roundSec = minutes <= 12 ? 120 : 180;

  const modes: CampRoundSpec['mode'][] = wantsTiming
    ? ['conditioning', 'doubleend', 'speedbag', 'slipbag', 'timingrope', 'sparring']
    : wantsDefense
    ? ['conditioning', 'headfoot', 'slipbag', 'sticks', 'counter', 'sparring']
    : wantsSparring
    ? ['conditioning', 'mitts', 'tactics', 'counter', 'sparring', 'sparring']
    : wantsBurn
    ? ['conditioning', 'shadow', 'heavybag', 'speedbag', 'reaction', 'sparring']
    : ['conditioning', 'shadow', 'mitts', 'timingrope', 'sparring', 'conditioning'];

  const labels: Record<CampRoundSpec['mode'], { ar: string; en: string }> = {
    conditioning: { ar: 'إحماء نط الحبل وحركة القدمين', en: 'Jump Rope & Footwork Warm-up' },
    shadow: { ar: 'ملاكمة الظل والإيقاع', en: 'Shadowboxing Rhythm' },
    mitts: { ar: 'كومبوهات الكف الدقيقة', en: 'Precision Focus Mitts' },
    heavybag: { ar: 'قوة الكيس الثقيل', en: 'Heavy Bag Power' },
    cobra: { ar: 'ارتداد كيس الكوبرا', en: 'Cobra Reflex Bag' },
    doubleend: { ar: 'الكرة المزدوجة (توقيت ودقة)', en: 'Double-End Bag Timing' },
    sticks: { ar: 'تفادي العصي السريعة', en: 'Sparring Sticks Evade' },
    timingrope: { ar: 'حبل التوقيت (كيس + حبل + عصا)', en: 'Timing Rope (Bag + Rope + Sticks)' },
    counter: { ar: 'التفادي والكاونتر الفوري', en: 'Slip & Counter Flow' },
    tactics: { ar: 'قراءة الخدع والتكتيك', en: 'Tactics & Feint IQ' },
    reaction: { ar: 'انفجار رد الفعل', en: 'Reaction Burst' },
    sparring: { ar: 'اسبارنج ذكي حي', en: 'Live Adaptive AI Sparring' },
    headfoot: { ar: 'حركة الرأس والقدمين', en: 'Head & Footwork Angles' },
    combos: { ar: 'إتقان الكومبوهات', en: 'Combo Mastery' },
    speedbag: { ar: 'إيقاع كرة السرعة', en: 'Speed Bag Rhythm' },
    slipbag: { ar: 'تفادي الكيس البندولي', en: 'Maize Slip Bag' },
    warmup: { ar: 'إحماء وتهدئة ديناميكية', en: 'Warmup & Cool-Down' },
    fightiq: { ar: 'ذكاء القتال وسيناريوهات الحلبة', en: 'Fight IQ Scenarios' },
  };

  const rounds: CampRoundSpec[] = Array.from({ length: roundCount }, (_, idx) => {
    const m = modes[idx % modes.length];
    return {
      mode: m,
      titleAr: `جولة ${idx + 1}: ${labels[m].ar}`,
      titleEn: `Round ${idx + 1}: ${labels[m].en}`,
      durationSec: idx === 0 ? Math.min(120, roundSec) : roundSec,
      restDrillAr: idx % 2 === 0 ? 'تنفس عميق + دوران أكتاف' : 'حركة قدمين خفيفة مع حراسة عالية',
      restDrillEn: idx % 2 === 0 ? 'Deep breathing + shoulder rolls' : 'Light footwork with high guard',
    };
  });

  return {
    id: `local-ai-camp-${Date.now()}`,
    nameAr: `خطة مخصصة (${minutes} دقيقة)`,
    nameEn: `Custom Plan (${minutes} min)`,
    descAr: `مصممة محلياً حسب هدفك: ${goalPrompt.slice(0, 80)}`,
    descEn: `Tailored offline for your goal: ${goalPrompt.slice(0, 80)}`,
    level,
    rounds,
  };
}

export async function requestAiGeneratedWorkout(params: {
  goalPrompt: string;
  minutes: number;
  level: 'beginner' | 'intermediate' | 'pro';
  stance: Stance;
}): Promise<{ camp: StructuredCamp | null; source?: 'gemini' | 'offline_local'; error?: string }> {
  if (isStandaloneOfflineEnv()) {
    return {
      camp: buildOfflineGeneratedWorkout(params.goalPrompt, params.minutes, params.level),
      source: 'offline_local',
    };
  }

  try {
    const res = await fetch('/api/ai/generate-workout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        camp: null,
        error: errBody.message || `AI workout generator failed (${res.status})`,
      };
    }

    const json = await res.json();
    return { camp: json.data as StructuredCamp, source: 'gemini' };
  } catch {
    return {
      camp: buildOfflineGeneratedWorkout(params.goalPrompt, params.minutes, params.level),
      source: 'offline_local',
    };
  }
}
